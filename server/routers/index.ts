import { router } from "../trpc";
import { authRouter } from "./auth";
import { gamesRouter } from "./games";
import { adsRouter } from "./ads";
import { adminRouter } from "./admin";
import { paymentRouter } from "./payments";
import {
  offersRouter, partnersRouter, messagesRouter, notificationsRouter,
  reservationsRouter, boxesRouter, broadcastRouter, citiesRouter,
  subscriptionRouter, advertiserProfileRouter,
  walletRouter, rewardsRouter,
} from "./misc";
import { socialRouter } from "./social";

export const appRouter = router({
  auth:               authRouter,
  games:              gamesRouter,
  ads:                adsRouter,
  offers:             offersRouter,
  partners:           partnersRouter,
  messages:           messagesRouter,
  notifications:      notificationsRouter,
  reservations:       reservationsRouter,
  boxes:              boxesRouter,
  broadcast:          broadcastRouter,
  cities:             citiesRouter,
  subscriptions:      subscriptionRouter,
  payment:            paymentRouter,
  // FIX #7: socialAddon conservé pour rétro-compat client, doublons supprimés
  socialAddon:        socialRouter,
  social:             socialRouter,
  wallet:             walletRouter,
  rewards:            rewardsRouter,
  admin:              adminRouter,
  advertiserProfile:  advertiserProfileRouter,
  // Note: subscriptionManager, subscriptionAdmin, gameContracts aliases removed (duplicates)
});

export type AppRouter = typeof appRouter;
