import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import { compare, hash } from "bcryptjs";
import { QueryFailedError, Repository } from "typeorm";
import { LoginDto } from "./login.dto";
import { ProfileDto } from "./profile.dto";
import { RegisterDto } from "./register.dto";
import { User } from "./user.entity";

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly jwt: JwtService,
  ) {}

  private publicUser(user: User) {
    return { id: user.id, name: user.name, email: user.email, bio: user.bio };
  }

  private async session(user: User) {
    return {
      token: await this.jwt.signAsync({ sub: user.id }),
      user: this.publicUser(user),
    };
  }

  async register(dto: RegisterDto) {
    if (Buffer.byteLength(dto.password, "utf8") > 72) {
      throw new BadRequestException("Password must use at most 72 bytes.");
    }
    try {
      const user = await this.users.save(this.users.create({
        name: dto.name,
        email: dto.email,
        bio: "",
        passwordHash: await hash(dto.password, 12),
      }));
      return this.session(user);
    } catch (error) {
      if (error instanceof QueryFailedError
          && (error.driverError as { code?: string }).code === "23505") {
        throw new ConflictException("An account with this email already exists.");
      }
      throw error;
    }
  }

  async login(dto: LoginDto) {
    const user = await this.users.findOne({
      where: { email: dto.email },
      select: { id: true, name: true, email: true, bio: true, passwordHash: true },
    });
    if (!user || Buffer.byteLength(dto.password, "utf8") > 72
        || !(await compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException("Email or password is incorrect.");
    }
    return this.session(user);
  }

  async me(id: number) {
    const user = await this.users.findOneBy({ id });
    if (!user) throw new UnauthorizedException("Please log in again.");
    return this.publicUser(user);
  }

  async updateProfile(id: number, dto: ProfileDto) {
    await this.me(id);
    await this.users.update(id, { name: dto.name, bio: dto.bio });
    return this.me(id);
  }
}
