import { Body, Controller, Get, HttpCode, Post, Put, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "./auth.guard";
import type { AuthRequest } from "./auth.guard";
import { AuthService } from "./auth.service";
import { LoginDto } from "./login.dto";
import { ProfileDto } from "./profile.dto";
import { RegisterDto } from "./register.dto";

@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post("register")
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Post("login")
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Get("me")
  @UseGuards(AuthGuard)
  me(@Req() request: AuthRequest) {
    return this.auth.me(request.userId);
  }

  @Put("me")
  @UseGuards(AuthGuard)
  updateProfile(@Body() dto: ProfileDto, @Req() request: AuthRequest) {
    return this.auth.updateProfile(request.userId, dto);
  }
}
