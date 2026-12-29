import { Catch, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import type { Response } from 'express';
import { ErreurMetier } from '@eventflow/domaine';

@Catch(ErreurMetier)
export class ErreursMetierFilter implements ExceptionFilter {
  catch(erreur: ErreurMetier, host: ArgumentsHost) {
    host.switchToHttp().getResponse<Response>().status(422).json({ message: erreur.message });
  }
}
