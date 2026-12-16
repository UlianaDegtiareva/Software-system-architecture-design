import { JwtService } from '@nestjs/jwt';
import { JWT_SECRET } from '../src/purchases.module';

const [userId = '11111111-1111-4111-8111-111111111111', role = 'STUDENT'] = process.argv.slice(2);
console.log(new JwtService({ secret: JWT_SECRET }).sign({ sub: userId, role }, { expiresIn: '1h' }));
