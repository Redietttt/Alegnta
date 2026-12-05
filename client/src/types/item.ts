export interface Item {
  id: number;
  title: string;
  completed: boolean;
}

export interface HealthResponse {
  status: string;
  timestamp: string;
  uptimeSeconds: number;
}
