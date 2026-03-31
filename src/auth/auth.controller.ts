import { Body, Controller, Get, Patch, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { VerifyEmailDto } from './dto/verify-email.dto.js';
import { JwtAuthGuard, type JwtAccessPayload } from './jwt-auth.guard.js';
import { AdminLoginDto } from './dto/adminLogin.tdo.js';
import { InitInfoDto } from './dto/init-info.dto.js';
import { PhoneSendCodeDto } from './dto/phone-send-code.dto.js';
import { PhoneVerifyCodeDto } from './dto/phone-verify-code.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  register(@Body() dto: RegisterDto) {
    console.log('register', dto);
    return this.authService.register(dto);
  }

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto);
  }

  @Post('verify-email')
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.authService.verifyEmail(dto.token);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: Request & { user: JwtAccessPayload }) {
    return this.authService.getProfile(req.user.sub);
  }

  @Post('adminLogin')
  adminLogin(@Body() dto: AdminLoginDto) {
    return this.authService.adminLogin(dto);
  }

  @Patch('init-info')
  @UseGuards(JwtAuthGuard)
  initInfo(@Req() req: Request & { user: JwtAccessPayload }, @Body() dto: InitInfoDto) {
    return this.authService.updateInitInfo(req.user.sub, dto);
  }

  @Post('phone/send-code')
  @UseGuards(JwtAuthGuard)
  sendPhoneCode(@Req() req: Request & { user: JwtAccessPayload }, @Body() dto: PhoneSendCodeDto) {
    return this.authService.sendPhoneCode(req.user.sub, dto);
  }

  @Post('phone/verify-code')
  @UseGuards(JwtAuthGuard)
  verifyPhoneCode(@Req() req: Request & { user: JwtAccessPayload }, @Body() dto: PhoneVerifyCodeDto) {
    return this.authService.verifyPhoneCode(req.user.sub, dto);
  }
}
