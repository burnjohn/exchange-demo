// Store of the seller cabinet (My sales): the actor's own sales only.
import { useSideCabinet } from './useSideCabinet.js';

export const useSellerCabinet = (initial) => useSideCabinet('seller', initial);
