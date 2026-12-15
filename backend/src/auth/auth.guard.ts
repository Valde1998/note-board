import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import type { Request } from "express";
import { Repository } from "typeorm";
import { User } from "./user.entity";

export type AuthRequest = Request & { userId: number };

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    const [scheme, token] = request.headers.authorization?.split(" ") ?? [];
    if (scheme !== "Bearer" || !token) {
      throw new UnauthorizedException("Please log in.");
    }
    try {
      const payload = await this.jwt.verifyAsync<{ sub: number }>(token);
      if (!Number.isSafeInteger(payload.sub) || payload.sub < 1 || payload.sub > 2147483647
          || !await this.users.existsBy({ id: payload.sub })) {
        throw new Error("Invalid user id");
      }
      request.userId = payload.sub;
      return true;
    } catch {
      throw new UnauthorizedException("Please log in again.");
    }
  }
}
