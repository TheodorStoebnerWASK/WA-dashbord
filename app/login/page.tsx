import { passordAv, ssoOppsett } from '@/lib/sso';
import Innlogging from './Innlogging';

export const dynamic = 'force-dynamic'; // innstillingene leses når siden åpnes, ikke ved bygging
export default function Side() { return <Innlogging microsoft={!!ssoOppsett()} medPassord={!passordAv()} />; }
