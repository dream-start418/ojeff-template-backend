import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor() {
    const port = Number(process.env.EMAIL_PORT) || 587;
    this.transporter = nodemailer.createTransport({
      host: process.env.EMAIL_HOST,
      port,
      secure: false,
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD,
      },
    });
  }

  async sendEmail(to: string, subject: string, text: string) {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to,
      subject,
      text,
    };
    await this.transporter.sendMail(mailOptions);
  }

  async sendVerifyEmail(to: string, verifyLink: string) {
    await this.sendEmail(
      to,
      'メールアドレスの確認',
      `次のリンクを開いてメール認証を完了してください:\n\n${verifyLink}\n`,
    );
  }
}