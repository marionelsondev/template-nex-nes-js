import { Global, Module } from '@nestjs/common';
import { CryptoService } from './crypto.service.js';
import { PasswordsService } from './passwords.service.js';

@Global()
@Module({
  providers: [CryptoService, PasswordsService],
  exports: [CryptoService, PasswordsService],
})
export class CryptoModule {}
