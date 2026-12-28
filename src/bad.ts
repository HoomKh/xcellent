/* a refusal with a status, and words a visitor may read */
export class Bad extends Error { status: number; constructor(status: number, m: string) { super(m); this.status = status; } }
