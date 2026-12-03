/** Un envío confirmado del corte; se conserva aunque se corrija o se genere el pedido. */
export interface EnvioCorte {
  id: string;
  numero?: number;
  entrega?: number;
  fecha: string;
  usuario: string;
  destino: 'bot' | 'dxfs' | 'maquina';
  carpeta: string;
  parcial?: boolean;
  /** Lo que hay que recordar del envío (p. ej. que el corte del DWG cambió después de revisarlo). */
  nota?: string;
  excepcionCorte?: { huella: string; motivo: string; usuario: string; fecha: string };
  archivos: { filename: string; savedPath: string; dxfBase64?: string }[];
}
