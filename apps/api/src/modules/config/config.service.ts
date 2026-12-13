import { Injectable } from "@nestjs/common";
import {
  getCorsOrigins,
  loadEnvFiles,
  type ServerEnv,
  validateServerEnv,
} from "@ternak-akun/config";

@Injectable()
export class AppConfigService {
  public readonly env: ServerEnv;

  constructor() {
    loadEnvFiles();
    this.env = validateServerEnv(process.env);
  }

  static fromRawEnv(rawEnv: Record<string, string | undefined>): AppConfigService {
    const instance = Object.create(AppConfigService.prototype) as { env: ServerEnv };
    instance.env = validateServerEnv(rawEnv);
    return instance as AppConfigService;
  }

  get corsOrigins(): string[] {
    return getCorsOrigins(this.env);
  }

  get isProduction(): boolean {
    return this.env.NODE_ENV === "production";
  }
}
