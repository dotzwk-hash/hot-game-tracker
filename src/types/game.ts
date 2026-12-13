export type Platform = 'PC' | 'Switch' | 'PS5' | 'Xbox' | (string & {});

export interface StoreUrls {
  steam?: string;
  nintendo?: string;
  playstation?: string;
  xbox?: string;
  official?: string;
}

export interface GameItem {
  id: string;
  title: string;
  titleJa: string;
  summary: string;
  summaryJa: string;
  genres: string[];
  platforms: Platform[];
  releaseDate: string;
  rating: number | null;
  ratingCount: number;
  hypes: number;
  currentPlayers: number | null;
  steamReviewLabel: string | null;
  trendScore: number;
  coverUrl: string;
  storeUrls: StoreUrls;
}

export interface StreamerTrendItem {
  igdbId: string | null;
  twitchGameId: string;
  title: string;
  titleJa: string;
  boxArtUrl: string;
  totalViewers: number;
  activeStreams: number;
  viewersPerStream: number;
  streamerScore: number;
}

export interface GamesData {
  games: GameItem[];
  streamerTrends: StreamerTrendItem[];
  updatedAt: string;
}
