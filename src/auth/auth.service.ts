import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { EmailService } from '../email-service/email-service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { AdminLoginDto } from './dto/adminLogin.tdo.js';
import { InitInfoDto } from './dto/init-info.dto.js';
import { PhoneSendCodeDto } from './dto/phone-send-code.dto.js';
import { PhoneVerifyCodeDto } from './dto/phone-verify-code.dto.js';
import * as fs from 'fs';

@Injectable()
export class AuthService {
  // Temporary in-memory OTP storage for SMS verification.
  // Move to DB/Redis in production if you need persistence across restarts.
  private readonly phoneCodeStore = new Map<string, { code: string; phone: string; expiresAt: number }>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly emailService: EmailService,
  ) {}

  async register(dto: RegisterDto) {
    console.log('register', dto);
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('Email already registered');
    }
    console.log('existing', existing);
    let id = Math.random().toString(36).substring(2, 7);
    while (await this.prisma.user.findUnique({ where: { id } })) {
      id = Math.random().toString(36).substring(2, 7);
    }
    const password = Math.random().toString(36).substring(2, 15);
    console.log('password', password);
    const hashed = await bcrypt.hash(password, 10);
    console.log('hashed', hashed);
    const verifyEmailToken = randomBytes(32).toString('hex');
    const user = await this.prisma.user.create({
      data: {
        id,
        email: dto.email,
        password: hashed,
        verifyEmailToken,
      },
    });
    // send email to the current email address with verify email link
    const verifyEmailLink = `${process.env.FRONTEND_URL}/auth/verify-email?token=${user.verifyEmailToken}`;
    // console.log('verifyEmailLink', verifyEmailLink);
    // await this.emailService.sendVerifyEmail(user.email, verifyEmailLink);
    const message = `verifyEmailLink: ${verifyEmailLink} \nuser: ${user.email} \npassword: ${password}`;

    fs.writeFileSync('verifyEmailLink.txt', message, 'utf8');
    // const token = this.jwtService.sign({ sub: user.id, email: user.email });
    return { user: { id: user.id, email: user.email}, state: "success" };
  }

  async verifyEmail(token: string) {
    const trimmed = token?.trim();
    if (!trimmed) {
      throw new BadRequestException('Token is required');
    }
    const user = await this.prisma.user.findFirst({
      where: { verifyEmailToken: trimmed },
    });
    if (!user) {
      throw new BadRequestException('Invalid or expired verification link');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        verifyEmailAt: new Date(),
        verifyEmailToken: null,
      },
    });
    return {
      state: 'success' as const,
      user: { id: user.id, email: user.email },
    };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const match = await bcrypt.compare(dto.password, user.password);
    if (!match) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const token = this.jwtService.sign({ sub: user.id, email: user.email });
    return { 
      user: { 
        id: user.id, 
        email: user.email, 
        lastName: user.lastName,
        firstName: user.firstName,
        role: user.role,
        tel: user.tel,
      }, 
      token: token 
    };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true },
    });
    if (!user) {
      throw new UnauthorizedException('User not found');
    }
    return user;
  }

  async adminLogin(dto: AdminLoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email, role: 10 } });
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const match = await bcrypt.compare(dto.password, user.password);
    if (!match) {
      throw new UnauthorizedException('Invalid email or password');
    }
    const token = this.jwtService.sign({ sub: user.id, email: user.email });
    return {
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        lastName: user.lastName,
        firstName: user.firstName,
        tel: user.tel,
      },
      token: token,
    };
  }

  async updateInitInfo(userId: string, dto: InitInfoDto) {
    const lastName = dto.lastName?.trim();
    const firstName = dto.firstName?.trim();
    if (!lastName || !firstName) {
      throw new BadRequestException('lastName and firstName are required');
    }

    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        lastName,
        firstName,
      },
      select: {
        id: true,
        email: true,
        role: true,
        lastName: true,
        firstName: true,
        tel: true,
      },
    });

    return {
      state: 'success' as const,
      user,
    };
  }

  async sendPhoneCode(userId: string, dto: PhoneSendCodeDto) {
    const phone = this.normalizePhoneNumber(dto.phone);
    if (!phone) {
      throw new BadRequestException('phone is required');
    }
    if (!this.isValidPhoneNumber(phone)) {
      throw new BadRequestException('Invalid phone format');
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes
    this.phoneCodeStore.set(userId, { code, phone, expiresAt });

    await this.prisma.user.update({
      where: { id: userId },
      data: { tel: phone },
    });

    const smsApiUrl = process.env.SMS_API_URL?.trim();
    const smsApiToken = process.env.SMS_API_TOKEN?.trim();
    if (!smsApiUrl || !smsApiToken) {
      throw new BadRequestException('SMS API is not configured');
    }

    await this.sendSmsCode(userId, phone, code, smsApiUrl, smsApiToken);

    return {
      state: 'sent' as const,
      phone,
      isValidPhone: true,
      expiresInSec: 300,
    };
  }

  async verifyPhoneCode(userId: string, dto: PhoneVerifyCodeDto) {
    const code = dto.code?.trim();
    if (!code) {
      throw new BadRequestException('code is required');
    }

    const record = this.phoneCodeStore.get(userId);
    if (!record) {
      throw new BadRequestException('No pending verification. Please send code first.');
    }
    if (Date.now() > record.expiresAt) {
      this.phoneCodeStore.delete(userId);
      throw new BadRequestException('Verification code expired. Please request a new one.');
    }
    if (record.code !== code) {
      throw new BadRequestException('Invalid verification code');
    }

    this.phoneCodeStore.delete(userId);

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, email: true, tel: true },
    });

    return {
      state: 'success' as const,
      user,
    };
  }

  private async sendSmsCode(
    userId: string,
    phone: string,
    code: string,
    apiUrl: string,
    apiToken: string,
  ) {
    const textMessage = `認証コードは${code}です。3分以内に入力してください。`;
    const payload = {
      phone_number: phone,
      text_message: textMessage,
      click_count: false,
      bill_split_code: 'smslink_verify',
      user_reference: `verify_${userId}_${Date.now()}`.slice(0, 40),
    };

    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiToken}`,
      },
      body: JSON.stringify(payload),
    });

    const data = (await res.json().catch(() => null)) as
      | { result_code?: string; result_message?: string; message?: string }
      | null;
    if (!res.ok) {
      throw new BadRequestException(
        data?.result_message ?? data?.message ?? `Failed to send SMS code (${res.status})`,
      );
    }
    if (data?.result_code && data.result_code !== 'RST200001') {
      throw new BadRequestException(data.result_message ?? 'SMS配信に失敗しました');
    }
  }

  private normalizePhoneNumber(phone: string) {
    const raw = phone?.trim() ?? '';
    if (!raw) return '';
    let normalized = raw.replace(/[^\d+]/g, '');

    // Convert +81XXXXXXXXXX => 0XXXXXXXXXX for domestic mobile format.
    if (normalized.startsWith('+81')) {
      normalized = `0${normalized.slice(3)}`;
    }
    return normalized;
  }

  private isValidPhoneNumber(phone: string) {
    // Accept common JP mobile numbers: 090/080/070 + 8 digits (11 digits total).
    return /^0[789]0\d{8}$/.test(phone);
  }
}
