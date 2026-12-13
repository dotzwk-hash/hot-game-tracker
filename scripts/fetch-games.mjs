import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUTPUT_PATH = path.resolve(__dirname, '../public/data/games.json');

const REQUEST_SLEEP_MS = 350;
const IGDB_PAGE_LIMIT = 500;
const IGDB_OFFSETS = [0, 500, 1000, 1500, 2000, 2500];
const STEAM_STORE_SLEEP_MS = 1500;
const STEAM_PLAYERS_SLEEP_MS = 250;
const HTTP_TIMEOUT_MS = 15000;
const BATCH_SAFE_DEADLINE_MS = (27 * 60 + 30) * 1000; // 27分30秒
const TWITCH_TOP_GAMES_LIMIT = 50;
const TWITCH_STREAM_CANDIDATE_LIMIT = 25;
const TWITCH_STREAM_MAX_PAGES = 5;
const MIN_STREAMER_TOTAL_VIEWERS = 500;
const STREAMER_TRENDS_TOP_COUNT = 10;

const JAPANESE_CHAR_REGEX = /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]/;
const JAPANESE_KANA_REGEX = /[\u3040-\u309F\u30A0-\u30FF]/;

const NON_GAME_CATEGORY_BLACKLIST = new Set(
  [
    'Just Chatting',
    'Special Events',
    'Music',
    'Pools, Hot Tubs, and Beaches',
    'Sports',
    'Art',
    'Talk Shows & Podcasts',
    'ASMR',
    'IRL',
    'Food & Drink',
    'Travel & Outdoors',
    'Fitness & Health',
    'Science & Technology',
    'Makers & Crafting',
    'Beauty & Body Art',
    'Software and Game Development',
    'Politics',
    'Watch Parties',
    'Animals, Aquariums, and Zoos',
    'DJ',
    'DJs',
    'Crypto',
    'Slots',
    'Virtual Casino',
    'Casino',
    'Poker',
    'Co-working & Studying',
    "I'm Only Sleeping",
    'Always On',
  ].map((name) => name.toLowerCase())
);

const STEAM_REVIEW_LABELS_JA = {
  'Overwhelmingly Positive': '圧倒的に好評',
  'Very Positive': '非常に好評',
  Positive: '好評',
  'Mostly Positive': 'やや好評',
  Mixed: '賛否両論',
  'Mostly Negative': 'やや不評',
  Negative: '不評',
  'Very Negative': '非常に不評',
  'Overwhelmingly Negative': '圧倒的に不評',
};

const PLATFORM_NORMALIZE_MAP = {
  'PC (Microsoft Windows)': 'PC',
  PC: 'PC',
  'Nintendo Switch': 'Switch',
  'PlayStation 5': 'PS5',
  'Xbox Series X|S': 'Xbox',
  'Xbox One': 'Xbox',
  'PlayStation 4': 'PS4',
  Mac: 'PC',
  Linux: 'PC',
};

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isApproachingDeadline(batchStartTime) {
  return Date.now() - batchStartTime >= BATCH_SAFE_DEADLINE_MS;
}

export function containsJapanese(text) {
  if (typeof text !== 'string') return false;
  return JAPANESE_CHAR_REGEX.test(text);
}

/**
 * IGDB の alternative_names.name から日本語タイトル候補を抽出する。
 * ひらがな・カタカナを含む候補を最優先し、なければ漢字を含む候補を返す。
 */
export function extractJapaneseAlternativeName(alternativeNames) {
  if (!Array.isArray(alternativeNames)) return null;

  let kanjiCandidate = null;
  for (const entry of alternativeNames) {
    const name = typeof entry?.name === 'string' ? entry.name.trim() : '';
    if (!name) continue;
    if (JAPANESE_KANA_REGEX.test(name)) {
      return name;
    }
    if (!kanjiCandidate && JAPANESE_CHAR_REGEX.test(name)) {
      kanjiCandidate = name;
    }
  }

  return kanjiCandidate;
}

/**
 * キャッシュ内に日本語タイトルおよび日本語概要が存在するか判定する。
 * 前回タイムアウトやエラーで英語原文のままフォールバック保存されたケースは再取得対象とする。
 */
function hasCachedSteamJa(cachedGame) {
  if (!cachedGame) return false;
  const titleJa = typeof cachedGame.titleJa === 'string' ? cachedGame.titleJa.trim() : '';
  const summaryJa = typeof cachedGame.summaryJa === 'string' ? cachedGame.summaryJa.trim() : '';
  if (!titleJa || !summaryJa) return false;

  if (containsJapanese(titleJa) || containsJapanese(summaryJa)) {
    return true;
  }

  const title = typeof cachedGame.title === 'string' ? cachedGame.title.trim() : '';
  const summary = typeof cachedGame.summary === 'string' ? cachedGame.summary.trim() : '';
  return titleJa !== title || summaryJa !== summary;
}

async function loadExistingCache() {
  try {
    const raw = await fs.readFile(OUTPUT_PATH, 'utf-8');
    const parsed = JSON.parse(raw);
    const gamesMap = new Map();
    if (Array.isArray(parsed?.games)) {
      for (const game of parsed.games) {
        if (game?.id) {
          gamesMap.set(String(game.id), game);
        }
      }
    }
    const streamerTrends = Array.isArray(parsed?.streamerTrends) ? parsed.streamerTrends : [];
    console.log(
      `[fetch-games] Loaded existing cache from ${OUTPUT_PATH}: ${gamesMap.size} games, ${streamerTrends.length} streamerTrends.`
    );
    return { gamesMap, streamerTrends };
  } catch (error) {
    if (error?.code !== 'ENOENT') {
      console.warn(`[fetch-games] Failed to load existing cache (${error.message}). Starting fresh.`);
    }
    return { gamesMap: new Map(), streamerTrends: [] };
  }
}

function stripHtml(text) {
  if (!text) return '';
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 同接数の対数圧縮とIGDB注目度・評価を正規化して0〜100のtrendScoreを計算する
 */
export function calculateTrendScore({ currentPlayers, hypes, rating, ratingCount }) {
  const safeHypes = Math.max(0, Number(hypes) || 0);
  const safeRating = rating != null ? Math.min(100, Math.max(0, Number(rating))) : null;
  const safeRatingCount = Math.max(0, Number(ratingCount) || 0);

  // 同接数の対数圧縮 (200,000人で 1.0)
  const hasPlayers = currentPlayers != null && Number(currentPlayers) >= 0;
  const playerNorm = hasPlayers
    ? Math.min(1, Math.log10(Number(currentPlayers) + 1) / Math.log10(200000))
    : 0;

  // IGDB注目度の対数圧縮 (1,500 hypes で 1.0)
  const hypeNorm = Math.min(1, Math.log10(safeHypes + 1) / Math.log10(1500));

  // IGDB評価スコア × レビュー件数による信頼度係数 (500件で信頼度 1.0)
  const confidence = Math.min(1, Math.log10(safeRatingCount + 1) / Math.log10(500));
  const ratingNorm = safeRating != null ? (safeRating / 100) * (0.4 + 0.6 * confidence) : 0;

  const rawScore = hasPlayers
    ? playerNorm * 0.5 + hypeNorm * 0.25 + ratingNorm * 0.25
    : hypeNorm * 0.55 + ratingNorm * 0.45;

  return Math.round(Math.min(100, Math.max(0, rawScore * 100)) * 10) / 10;
}

/**
 * 配信者向けの狙い目スコア (0〜100) を計算する
 * - viewersPerStream (1配信あたりの平均視聴者数): 需要対供給の効率
 * - totalViewers (総視聴者数): カテゴリ全体の需要規模
 * - activeStreams (配信チャンネル数): 少なすぎず多すぎないライバル数の適正バランス（80配信付近をスイートスポットとするガウス曲線）
 */
export function calculateStreamerScore({ totalViewers, activeStreams, viewersPerStream }) {
  const safeViewers = Math.max(0, Number(totalViewers) || 0);
  const safeStreams = Math.max(0, Number(activeStreams) || 0);
  if (safeViewers <= 0 || safeStreams <= 0) return 0;

  const vps =
    typeof viewersPerStream === 'number' && Number.isFinite(viewersPerStream)
      ? Math.max(0, viewersPerStream)
      : safeViewers / safeStreams;

  // 1配信あたり視聴者数の対数正規化 (500人/配信で 1.0)
  const vpsNorm = Math.min(1, Math.log10(vps + 1) / Math.log10(500));

  // カテゴリ総視聴者数の対数正規化 (150,000人で 1.0)
  const demandNorm = Math.min(1, Math.log10(safeViewers + 1) / Math.log10(150000));

  // ライバル配信数の適正バランス (対数空間で 80 配信を中心にガウス分布で評価)
  const logStreams = Math.log10(Math.max(1, safeStreams));
  const optimalLogStreams = Math.log10(80);
  const competitionSweetSpot = Math.exp(-Math.pow((logStreams - optimalLogStreams) / 0.85, 2));

  const rawScore = vpsNorm * 0.45 + demandNorm * 0.3 + competitionSweetSpot * 0.25;
  return Math.round(Math.min(100, Math.max(0, rawScore * 100)) * 10) / 10;
}

async function getTwitchAccessToken(clientId, clientSecret) {
  const params = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    grant_type: 'client_credentials',
  });

  const res = await fetch(`https://id.twitch.tv/oauth2/token?${params.toString()}`, {
    method: 'POST',
  });

  if (!res.ok) {
    throw new Error(`Twitch OAuth failed: ${res.status} ${res.statusText}`);
  }

  const data = await res.json();
  return data.access_token;
}

async function fetchIgdbGamesPage(clientId, accessToken, offset, limit = IGDB_PAGE_LIMIT) {
  const recentReleaseThreshold = Math.floor(Date.now() / 1000) - 365 * 24 * 60 * 60;
  const query = [
    'fields id, name, alternative_names.name, summary, genres.name, platforms.name, first_release_date, total_rating, total_rating_count, hypes, cover.image_id, external_games.category, external_games.uid, websites.category, websites.url;',
    `where version_parent = null & cover != null & (hypes >= 10 | total_rating_count >= 30 | (first_release_date >= ${recentReleaseThreshold} & (hypes >= 3 | total_rating_count >= 5)));`,
    'sort hypes desc;',
    `limit ${limit};`,
    `offset ${offset};`,
  ].join('\n');

  const res = await fetch('https://api.igdb.com/v4/games', {
    method: 'POST',
    headers: {
      'Client-ID': clientId,
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'text/plain',
    },
    body: query,
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`IGDB /v4/games (offset=${offset}) failed: ${res.status} ${res.statusText}`);
  }

  return res.json();
}

async function fetchIgdbGames(clientId, accessToken, batchStartTime) {
  const allGames = [];
  const seenIds = new Set();

  for (let i = 0; i < IGDB_OFFSETS.length; i += 1) {
    const offset = IGDB_OFFSETS[i];
    if (isApproachingDeadline(batchStartTime)) {
      console.warn(
        `[fetch-games] Reached safe time limit (27m30s) during IGDB pagination at offset=${offset}. Continuing with ${allGames.length} games.`
      );
      break;
    }

    let pageGames;
    try {
      pageGames = await fetchIgdbGamesPage(clientId, accessToken, offset, IGDB_PAGE_LIMIT);
    } catch (error) {
      if (offset === 0) {
        throw error;
      }
      console.warn(
        `[fetch-games] IGDB pagination failed at offset=${offset} (${error.message}). Continuing with ${allGames.length} games.`
      );
      break;
    }

    if (!Array.isArray(pageGames) || pageGames.length === 0) {
      break;
    }

    for (const game of pageGames) {
      if (game?.id == null || seenIds.has(game.id)) continue;
      seenIds.add(game.id);
      allGames.push(game);
    }

    console.log(
      `[fetch-games] IGDB page offset=${offset}: fetched ${pageGames.length} games (total unique: ${allGames.length})`
    );

    if (pageGames.length < IGDB_PAGE_LIMIT) {
      break;
    }

    if (i < IGDB_OFFSETS.length - 1) {
      await sleep(REQUEST_SLEEP_MS);
    }
  }

  return allGames;
}

function extractSteamAppId(externalGames) {
  if (!Array.isArray(externalGames)) return null;
  // IGDB external_games category == 1 が Steam
  const steamEntry = externalGames.find((entry) => entry?.category === 1 && entry?.uid);
  return steamEntry ? String(steamEntry.uid) : null;
}

async function fetchSteamCurrentPlayers(appId) {
  try {
    const url = `https://api.steampowered.com/ISteamUserStats/GetNumberOfCurrentPlayers/v1/?appid=${encodeURIComponent(appId)}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(HTTP_TIMEOUT_MS) });
    if (res.status === 429) {
      console.warn(`[fetch-games] Steam GetNumberOfCurrentPlayers rate limited (429) for appId=${appId}. Skipping.`);
      return null;
    }
    if (!res.ok) return null;
    const data = await res.json();
    if (data?.response?.result === 1 && typeof data.response.player_count === 'number') {
      return data.response.player_count;
    }
    return null;
  } catch (error) {
    console.warn(`[fetch-games] Steam GetNumberOfCurrentPlayers error for appId=${appId}: ${error.message}`);
    return null;
  }
}

async function fetchSteamStoreDetailsJa(appId) {
  try {
    const url = `https://store.steampowered.com/api/appdetails?appids=${encodeURIComponent(appId)}&l=japanese`;
    const res = await fetch(url, { signal: AbortSignal.timeout(HTTP_TIMEOUT_MS) });
    if (res.status === 429) {
      console.warn(`[fetch-games] Steam appdetails rate limited (429) for appId=${appId}. Skipping.`);
      return null;
    }
    if (!res.ok) return null;
    const json = await res.json();
    const entry = json?.[appId];
    if (!entry?.success || !entry?.data) return null;
    return {
      titleJa: entry.data.name || null,
      summaryJa: stripHtml(entry.data.short_description || ''),
      headerImage: entry.data.header_image || null,
    };
  } catch (error) {
    console.warn(`[fetch-games] Steam appdetails error for appId=${appId}: ${error.message}`);
    return null;
  }
}

async function fetchSteamReviewLabel(appId) {
  try {
    const url = `https://store.steampowered.com/appreviews/${encodeURIComponent(appId)}?json=1&language=all&purchase_type=all&num_per_page=0`;
    const res = await fetch(url, { signal: AbortSignal.timeout(HTTP_TIMEOUT_MS) });
    if (res.status === 429) {
      console.warn(`[fetch-games] Steam appreviews rate limited (429) for appId=${appId}. Skipping.`);
      return null;
    }
    if (!res.ok) return null;
    const json = await res.json();
    const desc = json?.query_summary?.review_score_desc;
    if (!desc) return null;
    return STEAM_REVIEW_LABELS_JA[desc] ?? desc;
  } catch (error) {
    console.warn(`[fetch-games] Steam appreviews error for appId=${appId}: ${error.message}`);
    return null;
  }
}

function normalizePlatforms(platforms) {
  if (!Array.isArray(platforms)) return [];
  const normalized = new Set();
  for (const p of platforms) {
    const name = p?.name;
    if (!name) continue;
    normalized.add(PLATFORM_NORMALIZE_MAP[name] ?? name);
  }
  return Array.from(normalized);
}

function buildStoreUrls(steamAppId, websites) {
  const storeUrls = {};
  if (steamAppId) {
    storeUrls.steam = `https://store.steampowered.com/app/${steamAppId}/`;
  }
  if (Array.isArray(websites)) {
    for (const site of websites) {
      if (!site?.url) continue;
      if (site.category === 1 && !storeUrls.official) {
        storeUrls.official = site.url;
      } else if (site.url.includes('nintendo.com') && !storeUrls.nintendo) {
        storeUrls.nintendo = site.url;
      } else if (site.url.includes('playstation.com') && !storeUrls.playstation) {
        storeUrls.playstation = site.url;
      } else if (site.url.includes('xbox.com') && !storeUrls.xbox) {
        storeUrls.xbox = site.url;
      }
    }
  }
  return storeUrls;
}

function formatUnixDate(unixSeconds) {
  if (!unixSeconds) return '';
  const date = new Date(unixSeconds * 1000);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

async function fetchLiveGames(clientId, accessToken, existingGamesMap, batchStartTime) {
  console.log('[fetch-games] Fetching trending games from IGDB (/v4/games, up to 3,000 items)...');
  const igdbGames = await fetchIgdbGames(clientId, accessToken, batchStartTime);
  console.log(`[fetch-games] Retrieved ${igdbGames.length} games from IGDB. Merging Steam data & cache...`);

  const results = [];
  let cacheHitCount = 0;
  let steamStoreFetchedCount = 0;
  let steamPlayersFetchedCount = 0;
  let deadlineReachedLogged = false;

  for (let i = 0; i < igdbGames.length; i += 1) {
    const game = igdbGames[i];
    const gameId = `igdb-${game.id}`;
    const cachedGame = existingGamesMap.get(gameId) ?? null;
    const steamAppId = extractSteamAppId(game.external_games);
    const altTitleJa = extractJapaneseAlternativeName(game.alternative_names);

    let currentPlayers = cachedGame?.currentPlayers ?? null;
    let titleJa =
      (cachedGame?.titleJa && containsJapanese(cachedGame.titleJa) ? cachedGame.titleJa : null) ||
      altTitleJa ||
      cachedGame?.titleJa ||
      game.name;
    let summaryJa = cachedGame?.summaryJa || game.summary || '';
    let steamReviewLabel = cachedGame?.steamReviewLabel ?? null;
    let steamHeaderImage = null;

    const deadlineReached = isApproachingDeadline(batchStartTime);
    if (deadlineReached && !deadlineReachedLogged) {
      deadlineReachedLogged = true;
      console.warn(
        `[fetch-games] Reached safe time limit (27m30s) at ${i}/${igdbGames.length}. Stopping further Steam API requests and finalizing merged data.`
      );
    }

    if (steamAppId && !deadlineReached) {
      // 1. Steam Web API (GetNumberOfCurrentPlayers): 毎回最新値へ更新（リクエスト間 250ms スリープ）
      const players = await fetchSteamCurrentPlayers(steamAppId);
      steamPlayersFetchedCount += 1;
      if (players != null) {
        currentPlayers = players;
      }
      await sleep(STEAM_PLAYERS_SLEEP_MS);

      // 2. Steam Store API (appdetails?l=japanese): キャッシュに日本語タイトル・概要があればスキップ
      if (hasCachedSteamJa(cachedGame)) {
        cacheHitCount += 1;
        titleJa = cachedGame.titleJa;
        summaryJa = cachedGame.summaryJa;
        steamReviewLabel = cachedGame.steamReviewLabel ?? null;
      } else if (!isApproachingDeadline(batchStartTime)) {
        const storeJa = await fetchSteamStoreDetailsJa(steamAppId);
        steamStoreFetchedCount += 1;

        if (storeJa?.titleJa) titleJa = storeJa.titleJa;
        if (storeJa?.summaryJa) summaryJa = storeJa.summaryJa;
        if (storeJa?.headerImage) steamHeaderImage = storeJa.headerImage;

        if (steamReviewLabel == null && !isApproachingDeadline(batchStartTime)) {
          const reviewLabel = await fetchSteamReviewLabel(steamAppId);
          if (reviewLabel) {
            steamReviewLabel = reviewLabel;
          }
        }

        // Steam Store API のレート制限（429エラー）防止のため 1500ms スリープ
        await sleep(STEAM_STORE_SLEEP_MS);
      } else if (!deadlineReachedLogged) {
        deadlineReachedLogged = true;
        console.warn(
          `[fetch-games] Reached safe time limit (27m30s) at ${i}/${igdbGames.length}. Stopping further Steam API requests and finalizing merged data.`
        );
      }
    }

    const rating =
      typeof game.total_rating === 'number' ? Math.round(game.total_rating * 10) / 10 : null;
    const ratingCount = typeof game.total_rating_count === 'number' ? game.total_rating_count : 0;
    const hypes = typeof game.hypes === 'number' ? game.hypes : 0;

    const coverUrl = game.cover?.image_id
      ? `https://images.igdb.com/igdb/image/upload/t_cover_big/${game.cover.image_id}.jpg`
      : steamHeaderImage || cachedGame?.coverUrl || '';

    const item = {
      id: gameId,
      title: game.name,
      titleJa,
      summary: game.summary || '',
      summaryJa,
      genres: Array.isArray(game.genres) ? game.genres.map((g) => g.name).filter(Boolean) : [],
      platforms: normalizePlatforms(game.platforms),
      releaseDate: formatUnixDate(game.first_release_date),
      rating,
      ratingCount,
      hypes,
      currentPlayers,
      steamReviewLabel,
      trendScore: calculateTrendScore({ currentPlayers, hypes, rating, ratingCount }),
      coverUrl,
      storeUrls: buildStoreUrls(steamAppId, game.websites),
    };

    results.push(item);

    if ((i + 1) % 100 === 0 || i + 1 === igdbGames.length) {
      const elapsedSec = Math.round((Date.now() - batchStartTime) / 1000);
      console.log(
        `[fetch-games] Progress: ${i + 1}/${igdbGames.length} games processed (elapsed=${elapsedSec}s, cacheHit=${cacheHitCount}, steamStoreFetched=${steamStoreFetchedCount}, steamPlayersFetched=${steamPlayersFetchedCount})`
      );
    }
  }

  return results.sort((a, b) => b.trendScore - a.trendScore);
}

function isBlacklistedTwitchCategory(name) {
  if (!name) return true;
  return NON_GAME_CATEGORY_BLACKLIST.has(String(name).trim().toLowerCase());
}

function formatTwitchBoxArtUrl(templateUrl, width = 285, height = 380) {
  if (!templateUrl) return '';
  return templateUrl
    .replace('{width}', String(width))
    .replace('{height}', String(height));
}

function buildIgdbTitleJaMap(games) {
  const map = new Map();
  if (!Array.isArray(games)) return map;
  for (const game of games) {
    if (!game?.id || !game?.titleJa) continue;
    const rawId = String(game.id).replace(/^igdb-/, '');
    if (rawId) {
      map.set(rawId, game.titleJa);
    }
  }
  return map;
}

async function fetchTwitchTopGames(clientId, accessToken, limit = TWITCH_TOP_GAMES_LIMIT) {
  const url = `https://api.twitch.tv/helix/games/top?first=${encodeURIComponent(limit)}`;
  const res = await fetch(url, {
    headers: {
      'Client-Id': clientId,
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    throw new Error(`Twitch /helix/games/top failed: ${res.status} ${res.statusText}`);
  }

  const json = await res.json();
  return Array.isArray(json?.data) ? json.data : [];
}

async function fetchTwitchStreamsStatsForGame(
  clientId,
  accessToken,
  twitchGameId,
  maxPages = TWITCH_STREAM_MAX_PAGES
) {
  let totalViewers = 0;
  let activeStreams = 0;
  let cursor = null;

  for (let page = 0; page < maxPages; page += 1) {
    const params = new URLSearchParams({
      game_id: String(twitchGameId),
      first: '100',
    });
    if (cursor) {
      params.set('after', cursor);
    }

    const res = await fetch(`https://api.twitch.tv/helix/streams?${params.toString()}`, {
      headers: {
        'Client-Id': clientId,
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!res.ok) {
      throw new Error(
        `Twitch /helix/streams failed for game_id=${twitchGameId}: ${res.status} ${res.statusText}`
      );
    }

    const json = await res.json();
    const streams = Array.isArray(json?.data) ? json.data : [];
    for (const stream of streams) {
      totalViewers += Math.max(0, Number(stream?.viewer_count) || 0);
      activeStreams += 1;
    }

    cursor = json?.pagination?.cursor ?? null;

    // Twitch API のレート制限に配慮して 300ms 以上スリープ
    await sleep(REQUEST_SLEEP_MS);

    if (!cursor || streams.length < 100) {
      break;
    }
  }

  return { totalViewers, activeStreams };
}

async function fetchTwitchStreamerTrends(clientId, accessToken, games, batchStartTime) {
  if (isApproachingDeadline(batchStartTime)) {
    console.warn(
      '[fetch-games] Safe time limit (27m30s) already reached. Skipping Twitch streamer trends fetch.'
    );
    return [];
  }

  console.log('[fetch-games] Fetching top categories from Twitch Helix (/helix/games/top)...');
  const topCategories = await fetchTwitchTopGames(clientId, accessToken, TWITCH_TOP_GAMES_LIMIT);
  const gameCategories = topCategories
    .filter((cat) => cat?.id && cat?.name && !isBlacklistedTwitchCategory(cat.name))
    .slice(0, TWITCH_STREAM_CANDIDATE_LIMIT);

  console.log(
    `[fetch-games] Inspecting ${gameCategories.length} game categories via Twitch /helix/streams...`
  );

  const igdbTitleJaMap = buildIgdbTitleJaMap(games);
  const candidates = [];

  for (const category of gameCategories) {
    if (isApproachingDeadline(batchStartTime)) {
      console.warn(
        `[fetch-games] Reached safe time limit (27m30s) during Twitch streamer trends fetch (${candidates.length} collected).`
      );
      break;
    }

    try {
      const { totalViewers, activeStreams } = await fetchTwitchStreamsStatsForGame(
        clientId,
        accessToken,
        category.id,
        TWITCH_STREAM_MAX_PAGES
      );

      if (totalViewers < MIN_STREAMER_TOTAL_VIEWERS || activeStreams <= 0) {
        continue;
      }

      const viewersPerStream = Math.round((totalViewers / activeStreams) * 10) / 10;
      const streamerScore = calculateStreamerScore({
        totalViewers,
        activeStreams,
        viewersPerStream,
      });

      const igdbId = category.igdb_id ? String(category.igdb_id) : null;
      const titleJa = (igdbId && igdbTitleJaMap.get(igdbId)) || category.name;

      candidates.push({
        igdbId,
        twitchGameId: String(category.id),
        title: category.name,
        titleJa,
        boxArtUrl: formatTwitchBoxArtUrl(category.box_art_url),
        totalViewers,
        activeStreams,
        viewersPerStream,
        streamerScore,
      });
    } catch (error) {
      console.warn(`[fetch-games] Skipping Twitch category "${category.name}":`, error.message);
    }
  }

  return candidates
    .sort(
      (a, b) =>
        b.streamerScore - a.streamerScore ||
        b.viewersPerStream - a.viewersPerStream ||
        b.totalViewers - a.totalViewers
    )
    .slice(0, STREAMER_TRENDS_TOP_COUNT);
}

function steamCover(appId) {
  return `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${appId}/header.jpg`;
}

function buildFallbackDummyGames() {
  const rawGames = [
    {
      id: 'igdb-279661',
      title: 'Monster Hunter Wilds',
      titleJa: 'モンスターハンターワイルズ',
      summary:
        'The unbridled force of nature runs wild and relentless, with environments transforming drastically from one moment to the next in this next-generation hunting action RPG.',
      summaryJa:
        '刻一刻とダイナミックに姿を変えるフィールドで、驚天動地のハンティング体験が幕を開ける『モンスターハンター』シリーズ最新作。',
      genres: ['Action', 'RPG'],
      platforms: ['PC', 'PS5', 'Xbox'],
      releaseDate: '2025-02-28',
      rating: 89.4,
      ratingCount: 620,
      hypes: 1420,
      currentPlayers: 184500,
      steamReviewLabel: '非常に好評',
      coverUrl: steamCover(2246340),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/2246340/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-119133',
      title: 'Elden Ring',
      titleJa: 'エルデンリング',
      summary:
        'Rise, Tarnished, and be guided by grace to brandish the power of the Elden Ring and become an Elden Lord in the Lands Between.',
      summaryJa:
        'フロム・ソフトウェアとジョージ・R・R・マーティンが手掛ける本格ダークファンタジーアクションRPG。広大な狭間の地を探索し、エルデの王を目指せ。',
      genres: ['RPG', 'Action', 'Adventure'],
      platforms: ['PC', 'PS5', 'Xbox'],
      releaseDate: '2022-02-25',
      rating: 95.8,
      ratingCount: 2450,
      hypes: 980,
      currentPlayers: 68200,
      steamReviewLabel: '非常に好評',
      coverUrl: steamCover(1245620),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/1245620/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-151665',
      title: 'Palworld',
      titleJa: 'パルワールド',
      summary:
        'Fight, farm, build and work alongside mysterious creatures called Pals in this completely new multiplayer, open world survival and crafting game.',
      summaryJa:
        '不思議な生き物「パル」を集めて、戦闘・建築・農業・工場労働などを共に楽しむマルチプレイ対応オープンワールドサバイバルクラフトゲーム。',
      genres: ['Adventure', 'Survival', 'Indie'],
      platforms: ['PC', 'PS5', 'Xbox'],
      releaseDate: '2024-01-19',
      rating: 82.1,
      ratingCount: 890,
      hypes: 740,
      currentPlayers: 54300,
      steamReviewLabel: '非常に好評',
      coverUrl: steamCover(1623730),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/1623730/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-267306',
      title: 'Balatro',
      titleJa: 'バラトロ',
      summary:
        'A hypnotically satisfying deckbuilder where you play illegal poker hands, discover game-changing jokers, and trigger adrenaline-pumping, outrageous combos.',
      summaryJa:
        'ポーカーの役と特殊なジョーカーカードを組み合わせて規格外のスコアを叩き出す、中毒性抜群のローグライク・デッキ構築ゲーム。',
      genres: ['Card & Board Game', 'Strategy', 'Indie'],
      platforms: ['PC', 'Switch', 'PS5', 'Xbox'],
      releaseDate: '2024-02-20',
      rating: 92.6,
      ratingCount: 710,
      hypes: 510,
      currentPlayers: 28900,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(2379780),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/2379780/',
        nintendo: 'https://store-jp.nintendo.com/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-228530',
      title: 'Hades II',
      titleJa: 'ハデス II',
      summary:
        'Battle beyond the Underworld using dark sorcery to take on the Titan of Time in this bewitching sequel to the award-winning rogue-like dungeon crawler.',
      summaryJa:
        '冥界の王女メリノエとなり、魔術と武具を駆使して時の巨神クロノスに挑む、傑作ローグライクアクション待望の続編。',
      genres: ['Action', 'RPG', 'Indie'],
      platforms: ['PC', 'Switch'],
      releaseDate: '2024-05-06',
      rating: 93.2,
      ratingCount: 540,
      hypes: 860,
      currentPlayers: 21400,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(1145350),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/1145350/',
        nintendo: 'https://store-jp.nintendo.com/',
      },
    },
    {
      id: 'igdb-252826',
      title: 'Metaphor: ReFantazio',
      titleJa: 'メタファー：リファンタジオ',
      summary:
        'From the creative minds behind Persona 3, 4, and 5 comes a fantasy RPG where you write your destiny and rise above fear in a kingdom in turmoil.',
      summaryJa:
        '『ペルソナ』シリーズのクリエイター陣が贈る完全新作ファンタジーRPG。王位争奪戦を巡る壮大な旅と戦略的なコマンドバトルを描く。',
      genres: ['RPG', 'Turn-based strategy'],
      platforms: ['PC', 'PS5', 'Xbox'],
      releaseDate: '2024-10-11',
      rating: 93.5,
      ratingCount: 680,
      hypes: 790,
      currentPlayers: 19600,
      steamReviewLabel: '非常に好評',
      coverUrl: steamCover(2679460),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/2679460/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-119388',
      title: 'The Legend of Zelda: Tears of the Kingdom',
      titleJa: 'ゼルダの伝説 ティアーズ オブ ザ キングダム',
      summary:
        'An epic adventure across the land and skies of Hyrule awaits, where your imagination fuels new abilities to craft, explore, and battle.',
      summaryJa:
        '果てなき冒険は、大空へ。ハイラルの大地と空、そして地底を舞台に、自由な発想とクラフト能力で謎と強敵に挑むアクションアドベンチャー。',
      genres: ['Adventure', 'Action', 'Puzzle'],
      platforms: ['Switch'],
      releaseDate: '2023-05-12',
      rating: 96.2,
      ratingCount: 1850,
      hypes: 1350,
      currentPlayers: null,
      steamReviewLabel: null,
      coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/co5vmg.jpg',
      storeUrls: {
        nintendo: 'https://store-jp.nintendo.com/',
      },
    },
    {
      id: 'igdb-254188',
      title: 'Super Mario Bros. Wonder',
      titleJa: 'スーパーマリオブラザーズ ワンダー',
      summary:
        'Classic Mario side-scrolling gameplay is turned on its head with the addition of Wonder Flowers that transform courses in unexpected ways.',
      summaryJa:
        '新アイテム「ワンダーフラワー」に触れるとコースの遊びが劇的に変化！驚きと発見に満ちた2D横スクロールマリオの完全新作。',
      genres: ['Platform', 'Adventure'],
      platforms: ['Switch'],
      releaseDate: '2023-10-20',
      rating: 91.8,
      ratingCount: 920,
      hypes: 940,
      currentPlayers: null,
      steamReviewLabel: null,
      coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/co6nnl.jpg',
      storeUrls: {
        nintendo: 'https://store-jp.nintendo.com/',
      },
    },
    {
      id: 'igdb-305152',
      title: 'Astro Bot',
      titleJa: 'アストロボット',
      summary:
        'Join Astro in a supersized space adventure across more than 50 planets packed with PlayStation heritage, creative power-ups, and tactile DualSense feedback.',
      summaryJa:
        '50以上の個性豊かな惑星を巡り、散りばめられた仲間たちを救出する3Dアクション。DualSenseの触覚フィードバックを活かした極上の操作感が魅力。',
      genres: ['Platform', 'Adventure'],
      platforms: ['PS5'],
      releaseDate: '2024-09-06',
      rating: 94.6,
      ratingCount: 760,
      hypes: 880,
      currentPlayers: null,
      steamReviewLabel: null,
      coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/co87cu.jpg',
      storeUrls: {
        playstation: 'https://store.playstation.com/',
      },
    },
    {
      id: 'igdb-137269',
      title: 'Black Myth: Wukong',
      titleJa: '黒神話：悟空',
      summary:
        'An action RPG rooted in Chinese mythology. Set out as the Destined One to venture into the challenges and marvels ahead to uncover the obscured truth.',
      summaryJa:
        '中国神話『西遊記』を題材にした重厚なアクションRPG。「天命人」として数々の妖怪や強大なボスと激闘を繰り広げる。',
      genres: ['Action', 'RPG'],
      platforms: ['PC', 'PS5'],
      releaseDate: '2024-08-20',
      rating: 86.7,
      ratingCount: 1120,
      hypes: 1280,
      currentPlayers: 92400,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(2358720),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/2358720/',
        playstation: 'https://store.playstation.com/',
      },
    },
    {
      id: 'igdb-250616',
      title: 'Helldivers 2',
      titleJa: 'ヘルダイバー2',
      summary:
        'The Galaxy’s Last Line of Offence. Enlist in the Helldivers and join the fight for freedom across a hostile galaxy in a fast, frantic, and ferocious third-person shooter.',
      summaryJa:
        '銀河の自由と管理民主主義を守るため、最大4人で協力して強大なエイリアン軍団に立ち向かう白熱のサードパーソン・コープシューター。',
      genres: ['Shooter', 'Action'],
      platforms: ['PC', 'PS5'],
      releaseDate: '2024-02-08',
      rating: 85.4,
      ratingCount: 980,
      hypes: 810,
      currentPlayers: 49800,
      steamReviewLabel: 'やや好評',
      coverUrl: steamCover(553850),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/553850/',
        playstation: 'https://store.playstation.com/',
      },
    },
    {
      id: 'igdb-119171',
      title: "Baldur's Gate 3",
      titleJa: 'バルダーズ・ゲート3',
      summary:
        'Gather your party and return to the Forgotten Realms in a tale of fellowship and betrayal, sacrifice and survival, and the lure of absolute power.',
      summaryJa:
        '圧倒的な自由度と膨大な選択肢が物語を織りなす王道ターン制ファンタジーRPG。仲間と共にフォーゴトン・レルムの運命を切り開け。',
      genres: ['RPG', 'Strategy', 'Adventure'],
      platforms: ['PC', 'PS5', 'Xbox'],
      releaseDate: '2023-08-03',
      rating: 96.4,
      ratingCount: 2300,
      hypes: 1100,
      currentPlayers: 76500,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(1086940),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/1086940/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-252829',
      title: 'Persona 3 Reload',
      titleJa: 'ペルソナ3 リロード',
      summary:
        'Step into the shoes of a transfer student thrust into an unexpected fate when entering the hour hidden between one day and the next.',
      summaryJa:
        '名作『ペルソナ3』を最新グラフィックと洗練されたシステムで完全リメイク。影時間の謎と特別課外活動部の青春を描くジュブナイルRPG。',
      genres: ['RPG', 'Turn-based strategy'],
      platforms: ['PC', 'PS5', 'Xbox'],
      releaseDate: '2024-02-02',
      rating: 89.7,
      ratingCount: 640,
      hypes: 670,
      currentPlayers: 11200,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(2161700),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/2161700/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-204350',
      title: 'Final Fantasy VII Rebirth',
      titleJa: 'ファイナルファンタジーVII リバース',
      summary:
        'Cloud and his comrades escape the dystopian city of Midgar and embark on a journey across the wide world in pursuit of the vengeful swordsman Sephiroth.',
      summaryJa:
        'ミッドガルを脱出したクラウドたちが広大なワールドマップを巡り、宿敵セフィロスを追う『FFVII リメイク』プロジェクト第2作。',
      genres: ['RPG', 'Action', 'Adventure'],
      platforms: ['PS5', 'PC'],
      releaseDate: '2024-02-29',
      rating: 92.4,
      ratingCount: 830,
      hypes: 1150,
      currentPlayers: 24700,
      steamReviewLabel: '非常に好評',
      coverUrl: steamCover(2909400),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/2909400/',
        playstation: 'https://store.playstation.com/',
      },
    },
    {
      id: 'igdb-17000',
      title: 'Stardew Valley',
      titleJa: 'スターデューバレー',
      summary:
        'You have inherited your grandfather’s old farm plot in Stardew Valley. Armed with hand-me-down tools and a few coins, you set out to begin your new life.',
      summaryJa:
        '祖父から受け継いだ荒れ果てた農場を再建し、作物栽培・牧畜・採掘・住人との交流を気ままに楽しめる不朽の名作スローライフRPG。',
      genres: ['Simulator', 'RPG', 'Indie'],
      platforms: ['PC', 'Switch', 'PS5', 'Xbox'],
      releaseDate: '2016-02-26',
      rating: 91.5,
      ratingCount: 2150,
      hypes: 420,
      currentPlayers: 83400,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(413150),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/413150/',
        nintendo: 'https://store-jp.nintendo.com/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-14593',
      title: 'Hollow Knight',
      titleJa: 'ホロウナイト',
      summary:
        'Forge your own path in Hollow Knight! An epic action adventure through a vast ruined kingdom of insects and heroes.',
      summaryJa:
        '滅びゆくムシたちの王国「ハロウネスト」の地下深くを探索する、美しくも歯ごたえのある2Dメトロイドヴァニア・アクションアドベンチャー。',
      genres: ['Platform', 'Adventure', 'Indie'],
      platforms: ['PC', 'Switch', 'PS5', 'Xbox'],
      releaseDate: '2017-02-24',
      rating: 92.8,
      ratingCount: 1980,
      hypes: 490,
      currentPlayers: 14600,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(367520),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/367520/',
        nintendo: 'https://store-jp.nintendo.com/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-267289',
      title: 'Lethal Company',
      titleJa: 'リーサルカンパニー',
      summary:
        'A co-op horror about scavenging at abandoned moons to sell scrap to the Company before your quota expires.',
      summaryJa:
        '廃墟と化した惑星でスクラップを集めてノルマ達成を目指す、ハプニングと絶叫が絶えない協力型ホラーアクション。',
      genres: ['Horror', 'Survival', 'Indie'],
      platforms: ['PC'],
      releaseDate: '2023-10-23',
      rating: 85.2,
      ratingCount: 520,
      hypes: 380,
      currentPlayers: 34200,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(1966720),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/1966720/',
      },
    },
    {
      id: 'igdb-19565',
      title: 'Factorio',
      titleJa: 'ファクトリオ',
      summary:
        'Build and maintain automated factories on an alien planet, mining resources, researching technologies, and defending against native enemies.',
      summaryJa:
        '未知の惑星で資源を採掘し、ベルトコンベアやロボットを駆使して巨大な自動化工場を建設・拡張していく極上の工場建設シミュレーション。',
      genres: ['Simulator', 'Strategy', 'Indie'],
      platforms: ['PC', 'Switch'],
      releaseDate: '2020-08-14',
      rating: 93.1,
      ratingCount: 1120,
      hypes: 460,
      currentPlayers: 38900,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(427520),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/427520/',
        nintendo: 'https://store-jp.nintendo.com/',
      },
    },
    {
      id: 'igdb-1877',
      title: 'Cyberpunk 2077',
      titleJa: 'サイバーパンク2077',
      summary:
        'An open-world, action-adventure RPG set in the megalopolis of Night City, where you play as a cyberpunk mercenary wrapped up in a do-or-die fight for survival.',
      summaryJa:
        '巨大都市ナイトシティを舞台に、謎めいたインプラントを巡る生存競争に身を投じるオープンワールド・アクションアドベンチャーRPG。',
      genres: ['RPG', 'Shooter', 'Adventure'],
      platforms: ['PC', 'PS5', 'Xbox'],
      releaseDate: '2020-12-10',
      rating: 86.9,
      ratingCount: 2680,
      hypes: 1200,
      currentPlayers: 46700,
      steamReviewLabel: '非常に好評',
      coverUrl: steamCover(1091500),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/1091500/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-191692',
      title: 'Street Fighter 6',
      titleJa: 'ストリートファイター6',
      summary:
        'Capcom’s newest challenger brings Fighting Ground, World Tour, and Battle Hub together with accessible Modern controls and deep competitive mechanics.',
      summaryJa:
        'ドライブシステムとモダン操作で初心者から上級者まで熱狂できる、対戦格闘ゲームの金字塔シリーズ最新作。',
      genres: ['Fighting', 'Action'],
      platforms: ['PC', 'PS5', 'Xbox'],
      releaseDate: '2023-06-02',
      rating: 90.3,
      ratingCount: 780,
      hypes: 690,
      currentPlayers: 26800,
      steamReviewLabel: '非常に好評',
      coverUrl: steamCover(1364780),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/1364780/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-217590',
      title: 'Like a Dragon: Infinite Wealth',
      titleJa: '龍が如く8',
      summary:
        'Two larger-than-life heroes, Ichiban Kasuga and Kazuma Kiryu, are brought together by the hand of fate in an RPG spanning Japan and Hawaii.',
      summaryJa:
        '春日一番と桐生一馬のダブル主人公で描くシリーズ最大級のドラマティックRPG。横浜とハワイを股にかけた大冒険と豊富なプレイスポットを収録。',
      genres: ['RPG', 'Adventure'],
      platforms: ['PC', 'PS5', 'Xbox'],
      releaseDate: '2024-01-26',
      rating: 89.8,
      ratingCount: 590,
      hypes: 610,
      currentPlayers: 7800,
      steamReviewLabel: '非常に好評',
      coverUrl: steamCover(2072450),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/2072450/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-204543',
      title: "Dragon's Dogma 2",
      titleJa: 'ドラゴンズドグマ 2',
      summary:
        'A narrative-driven single-player action RPG that challenges players to choose their own experience alongside AI-controlled Pawns in a richly detailed fantasy world.',
      summaryJa:
        'AI従者「ポーン」と共に広大な王道ファンタジー世界を旅するオープンワールドアクションRPG。物理演算と多彩なジョブが織りなす冒険が魅力。',
      genres: ['RPG', 'Action', 'Adventure'],
      platforms: ['PC', 'PS5', 'Xbox'],
      releaseDate: '2024-03-22',
      rating: 83.4,
      ratingCount: 640,
      hypes: 870,
      currentPlayers: 8900,
      steamReviewLabel: '賛否両論',
      coverUrl: steamCover(2054970),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/2054970/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-190890',
      title: 'Animal Well',
      titleJa: 'アニマルウェル',
      summary:
        'Explore a dense, interconnected labyrinth and unravel its many secrets. Collect items to manipulate your environment in surprising and meaningful ways.',
      summaryJa:
        '緻密なドット絵と幻想的な音響に包まれた迷宮を探索し、アイテムの意外な使い方で謎を解き明かす高評価メトロイドヴァニア・パズル。',
      genres: ['Puzzle', 'Platform', 'Indie'],
      platforms: ['PC', 'Switch', 'PS5'],
      releaseDate: '2024-05-09',
      rating: 90.6,
      ratingCount: 410,
      hypes: 320,
      currentPlayers: 2100,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(813230),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/813230/',
        nintendo: 'https://store-jp.nintendo.com/',
        playstation: 'https://store.playstation.com/',
      },
    },
    {
      id: 'igdb-206954',
      title: 'Dave the Diver',
      titleJa: 'デイヴ・ザ・ダイバー',
      summary:
        'A casual, singleplayer adventure RPG featuring deep-sea exploration and fishing during the day and sushi restaurant management at night.',
      summaryJa:
        '昼は神秘的なブルーホールでダイビングと漁を楽しみ、夜は獲れた魚で寿司屋を経営するハイブリッド・海洋アドベンチャーRPG。',
      genres: ['Adventure', 'RPG', 'Indie'],
      platforms: ['PC', 'Switch', 'PS5'],
      releaseDate: '2023-06-28',
      rating: 89.2,
      ratingCount: 820,
      hypes: 440,
      currentPlayers: 9400,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(1868140),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/1868140/',
        nintendo: 'https://store-jp.nintendo.com/',
        playstation: 'https://store.playstation.com/',
      },
    },
    {
      id: 'igdb-187570',
      title: 'Vampire Survivors',
      titleJa: 'ヴァンパイアサバイバーズ',
      summary:
        'Mow down thousands of night creatures and survive until dawn in this gothic horror casual game with rogue-lite elements.',
      summaryJa:
        '押し寄せる無数のモンスターを自動攻撃と多彩な武器進化で薙ぎ倒し、夜明けまで生き残る爽快ローグライト・サバイバルアクション。',
      genres: ['Action', 'Arcade', 'Indie'],
      platforms: ['PC', 'Switch', 'PS5', 'Xbox'],
      releaseDate: '2022-10-20',
      rating: 87.9,
      ratingCount: 1290,
      hypes: 350,
      currentPlayers: 12300,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(1794680),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/1794680/',
        nintendo: 'https://store-jp.nintendo.com/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-143616',
      title: 'Splatoon 3',
      titleJa: 'スプラトゥーン3',
      summary:
        'Enter the Splatlands, a sun-scorched desert inhabited by battle-hardened Inklings and Octolings, featuring 4v4 Turf War, Salmon Run, and story mode.',
      summaryJa:
        'インクを塗り合って陣地を競う4対4のナワバリバトルをはじめ、協力モード「サーモンラン」など多彩な遊びが詰まったアクションシューター。',
      genres: ['Shooter', 'Action'],
      platforms: ['Switch'],
      releaseDate: '2022-09-09',
      rating: 84.7,
      ratingCount: 680,
      hypes: 820,
      currentPlayers: null,
      steamReviewLabel: null,
      coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/co4q5e.jpg',
      storeUrls: {
        nintendo: 'https://store-jp.nintendo.com/',
      },
    },
    {
      id: 'igdb-217591',
      title: 'Pikmin 4',
      titleJa: 'ピクミン4',
      summary:
        'Meet Pikmin, small plantlike creatures you can grow, pluck, guide, and send into battle with enemies multiple times their size alongside rescue pup Oatchi.',
      summaryJa:
        '不思議な生き物「ピクミン」と相棒の宇宙犬「オッチン」と共に未知の惑星を探索し、遭難者を救助するAIアクションゲーム。',
      genres: ['Strategy', 'Adventure'],
      platforms: ['Switch'],
      releaseDate: '2023-07-21',
      rating: 88.6,
      ratingCount: 510,
      hypes: 640,
      currentPlayers: null,
      steamReviewLabel: null,
      coverUrl: 'https://images.igdb.com/igdb/image/upload/t_cover_big/co6982.jpg',
      storeUrls: {
        nintendo: 'https://store-jp.nintendo.com/',
      },
    },
    {
      id: 'igdb-152208',
      title: 'Forza Horizon 5',
      titleJa: 'フォルツァ ホライゾン 5',
      summary:
        'Explore the vibrant and ever-evolving open world landscapes of Mexico with limitless, fun driving action in hundreds of the world’s greatest cars.',
      summaryJa:
        'メキシコの広大で変化に富んだオープンワールドを数百台の名車で駆け抜ける、圧倒的美麗グラフィックのドライブレーシングゲーム。',
      genres: ['Racing', 'Simulator'],
      platforms: ['PC', 'Xbox'],
      releaseDate: '2021-11-09',
      rating: 90.1,
      ratingCount: 1140,
      hypes: 580,
      currentPlayers: 18200,
      steamReviewLabel: '非常に好評',
      coverUrl: steamCover(1551360),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/1551360/',
        xbox: 'https://www.xbox.com/',
      },
    },
    {
      id: 'igdb-142599',
      title: 'Indiana Jones and the Great Circle',
      titleJa: 'インディ・ジョーンズ/大いなる円環',
      summary:
        'Uncover one of history’s greatest mysteries in a first-person, single-player adventure set between the events of Raiders of the Lost Ark and The Last Crusade.',
      summaryJa:
        '考古学者インディ・ジョーンズとなり、世界中を巡って古代の秘宝と陰謀に迫る一人称視点のシネマティック・アクションアドベンチャー。',
      genres: ['Adventure', 'Action'],
      platforms: ['PC', 'Xbox', 'PS5'],
      releaseDate: '2024-12-09',
      rating: 87.3,
      ratingCount: 430,
      hypes: 770,
      currentPlayers: 6400,
      steamReviewLabel: '非常に好評',
      coverUrl: steamCover(2677660),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/2677660/',
        xbox: 'https://www.xbox.com/',
        playstation: 'https://store.playstation.com/',
      },
    },
    {
      id: 'igdb-75235',
      title: 'Slay the Spire',
      titleJa: 'スレイ・ザ・スパイア',
      summary:
        'We fused card games and roguelikes together to make the best single player deckbuilder we could. Craft a unique deck, encounter bizarre creatures, and discover relics.',
      summaryJa:
        'デッキ構築型カードゲームとローグライクを融合させた金字塔。カードとレリックのシナジーを組み立てて塔の頂上を目指せ。',
      genres: ['Card & Board Game', 'Strategy', 'Indie'],
      platforms: ['PC', 'Switch', 'PS5', 'Xbox'],
      releaseDate: '2019-01-23',
      rating: 90.4,
      ratingCount: 1470,
      hypes: 310,
      currentPlayers: 16900,
      steamReviewLabel: '圧倒的に好評',
      coverUrl: steamCover(646570),
      storeUrls: {
        steam: 'https://store.steampowered.com/app/646570/',
        nintendo: 'https://store-jp.nintendo.com/',
        playstation: 'https://store.playstation.com/',
        xbox: 'https://www.xbox.com/',
      },
    },
  ];

  return rawGames
    .map((game) => ({
      ...game,
      trendScore: calculateTrendScore({
        currentPlayers: game.currentPlayers,
        hypes: game.hypes,
        rating: game.rating,
        ratingCount: game.ratingCount,
      }),
    }))
    .sort((a, b) => b.trendScore - a.trendScore);
}

function buildFallbackDummyStreamerTrends(games) {
  const igdbTitleJaMap = buildIgdbTitleJaMap(games);
  const rawTrends = [
    {
      igdbId: '279661',
      twitchGameId: '1857489660',
      title: 'Monster Hunter Wilds',
      titleJaFallback: 'モンスターハンターワイルズ',
      boxArtUrl: steamCover(2246340),
      totalViewers: 48600,
      activeStreams: 135,
    },
    {
      igdbId: '267306',
      twitchGameId: '1241247829',
      title: 'Balatro',
      titleJaFallback: 'バラトロ',
      boxArtUrl: steamCover(2379780),
      totalViewers: 16400,
      activeStreams: 68,
    },
    {
      igdbId: '191692',
      twitchGameId: '55453844',
      title: 'Street Fighter 6',
      titleJaFallback: 'ストリートファイター6',
      boxArtUrl: steamCover(1364780),
      totalViewers: 27900,
      activeStreams: 112,
    },
    {
      igdbId: '267289',
      twitchGameId: '2085980140',
      title: 'Lethal Company',
      titleJaFallback: 'リーサルカンパニー',
      boxArtUrl: steamCover(1966720),
      totalViewers: 19200,
      activeStreams: 92,
    },
    {
      igdbId: '119133',
      twitchGameId: '512953',
      title: 'Elden Ring',
      titleJaFallback: 'エルデンリング',
      boxArtUrl: steamCover(1245620),
      totalViewers: 34500,
      activeStreams: 164,
    },
    {
      igdbId: '228530',
      twitchGameId: '2146970888',
      title: 'Hades II',
      titleJaFallback: 'ハデス II',
      boxArtUrl: steamCover(1145350),
      totalViewers: 11800,
      activeStreams: 54,
    },
    {
      igdbId: '151665',
      twitchGameId: '1337412928',
      title: 'Palworld',
      titleJaFallback: 'パルワールド',
      boxArtUrl: steamCover(1623730),
      totalViewers: 21500,
      activeStreams: 128,
    },
    {
      igdbId: '250616',
      twitchGameId: '766571430',
      title: 'Helldivers 2',
      titleJaFallback: 'ヘルダイバー2',
      boxArtUrl: steamCover(553850),
      totalViewers: 14700,
      activeStreams: 84,
    },
    {
      igdbId: '17000',
      twitchGameId: '490744',
      title: 'Stardew Valley',
      titleJaFallback: 'スターデューバレー',
      boxArtUrl: steamCover(413150),
      totalViewers: 12900,
      activeStreams: 76,
    },
    {
      igdbId: '252826',
      twitchGameId: '1708758711',
      title: 'Metaphor: ReFantazio',
      titleJaFallback: 'メタファー：リファンタジオ',
      boxArtUrl: steamCover(2679460),
      totalViewers: 9800,
      activeStreams: 48,
    },
  ];

  return rawTrends
    .map((item) => {
      const viewersPerStream = Math.round((item.totalViewers / item.activeStreams) * 10) / 10;
      const streamerScore = calculateStreamerScore({
        totalViewers: item.totalViewers,
        activeStreams: item.activeStreams,
        viewersPerStream,
      });
      const titleJa =
        (item.igdbId && igdbTitleJaMap.get(item.igdbId)) || item.titleJaFallback || item.title;

      return {
        igdbId: item.igdbId,
        twitchGameId: item.twitchGameId,
        title: item.title,
        titleJa,
        boxArtUrl: item.boxArtUrl,
        totalViewers: item.totalViewers,
        activeStreams: item.activeStreams,
        viewersPerStream,
        streamerScore,
      };
    })
    .sort(
      (a, b) =>
        b.streamerScore - a.streamerScore ||
        b.viewersPerStream - a.viewersPerStream ||
        b.totalViewers - a.totalViewers
    )
    .slice(0, STREAMER_TRENDS_TOP_COUNT);
}

async function main() {
  const batchStartTime = Date.now();
  const clientId = process.env.TWITCH_CLIENT_ID?.trim();
  const clientSecret = process.env.TWITCH_CLIENT_SECRET?.trim();
  const { gamesMap: existingGamesMap, streamerTrends: existingStreamerTrends } =
    await loadExistingCache();

  let games;
  let streamerTrends;

  if (!clientId || !clientSecret) {
    console.log(
      '[fetch-games] TWITCH_CLIENT_ID / TWITCH_CLIENT_SECRET が未設定のため、フォールバックダミーデータ(ゲーム30件・配信トレンド10件)を生成します。'
    );
    games = buildFallbackDummyGames();
    streamerTrends = buildFallbackDummyStreamerTrends(games);
  } else {
    let accessToken = null;
    try {
      console.log('[fetch-games] Requesting Twitch OAuth token...');
      accessToken = await getTwitchAccessToken(clientId, clientSecret);
    } catch (error) {
      console.error('[fetch-games] Twitch OAuth failed:', error);
      console.warn('[fetch-games] Falling back to dummy data.');
      games = buildFallbackDummyGames();
      streamerTrends = buildFallbackDummyStreamerTrends(games);
    }

    if (accessToken) {
      try {
        games = await fetchLiveGames(clientId, accessToken, existingGamesMap, batchStartTime);
        if (!games.length) {
          console.warn('[fetch-games] IGDB returned 0 games. Falling back to dummy games.');
          games = buildFallbackDummyGames();
        }
      } catch (error) {
        console.error('[fetch-games] Live IGDB/Steam fetch failed:', error);
        console.warn('[fetch-games] Falling back to dummy games (30 items).');
        games = buildFallbackDummyGames();
      }

      try {
        streamerTrends = await fetchTwitchStreamerTrends(
          clientId,
          accessToken,
          games,
          batchStartTime
        );
        if (!streamerTrends.length) {
          if (existingStreamerTrends.length > 0) {
            console.warn(
              `[fetch-games] Reusing ${existingStreamerTrends.length} cached streamer trends.`
            );
            streamerTrends = existingStreamerTrends;
          } else {
            console.warn(
              '[fetch-games] Twitch returned 0 streamer trends. Falling back to dummy streamer trends.'
            );
            streamerTrends = buildFallbackDummyStreamerTrends(games);
          }
        }
      } catch (error) {
        console.error('[fetch-games] Live Twitch streamer trends fetch failed:', error);
        if (existingStreamerTrends.length > 0) {
          console.warn(
            `[fetch-games] Reusing ${existingStreamerTrends.length} cached streamer trends.`
          );
          streamerTrends = existingStreamerTrends;
        } else {
          console.warn('[fetch-games] Falling back to dummy streamer trends (10 items).');
          streamerTrends = buildFallbackDummyStreamerTrends(games);
        }
      }
    }
  }

  const payload = {
    games,
    streamerTrends,
    updatedAt: new Date().toISOString(),
  };

  await fs.mkdir(path.dirname(OUTPUT_PATH), { recursive: true });
  await fs.writeFile(OUTPUT_PATH, `${JSON.stringify(payload, null, 2)}\n`, 'utf-8');
  const elapsedSec = Math.round((Date.now() - batchStartTime) / 1000);
  console.log(
    `[fetch-games] Wrote ${games.length} games and ${streamerTrends.length} streamerTrends to ${OUTPUT_PATH} (elapsed=${elapsedSec}s)`
  );
}

main().catch((err) => {
  console.error('[fetch-games] Fatal error:', err);
  process.exit(1);
});
