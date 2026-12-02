// Store of the buyer cabinet (My purchases): the actor's own purchases only.
import { useSideCabinet } from './useSideCabinet.js';

export const useBuyerCabinet = (initial) => useSideCabinet('buyer', initial);
