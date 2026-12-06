export interface BridgeExportResult {
  bridgeName: 'stitch' | 'penpot' | 'figma' | '21st' | 'canva' | 'ai-video';
  availableMcpDir: boolean;
  outputFiles: string[];
  notes: string;
}

export interface DesignBridgeAdapter<TInput> {
  readonly name: BridgeExportResult['bridgeName'];
  checkAvailability(): Promise<boolean>;
  exportPayload(outDir: string, input: TInput): Promise<BridgeExportResult>;
}
