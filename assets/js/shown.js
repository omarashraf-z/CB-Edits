// The campaigns visitors see: those with a photo. The others are only in the admin page, waiting for one.
import { CAMPAIGNS as ALL } from './campaigns.js?v=727e595d';
export const CAMPAIGNS = ALL.filter(c => c.cover);
