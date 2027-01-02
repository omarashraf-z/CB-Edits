// The campaigns visitors see: those with a photo. The others are only in the admin page, waiting for one.
import { CAMPAIGNS as ALL } from './campaigns.js?v=8f6352a2';
export const CAMPAIGNS = ALL.filter(c => c.cover);
