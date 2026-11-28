import type { Endpoint } from "payload";

import { syncPlayer } from "./syncPlayer";

/** POST /api/players/:id/reanalyse, used by the admin button. Only for logged-in editors. */
export const reanalyseEndpoint: Endpoint = {
  path: "/:id/reanalyse",
  method: "post",
  handler: async (req) => {
    if (!req.user) {
      return Response.json({ message: "Unauthorized" }, { status: 401 });
    }

    const id = req.routeParams?.id;

    if (typeof id !== "string") {
      return Response.json({ message: "Missing player id" }, { status: 400 });
    }

    try {
      return Response.json(await syncPlayer(req.payload, id));
    } catch (error) {
      req.payload.logger.error({ err: error, msg: "Re-analyse failed" });

      return Response.json({ message: "Analysis failed" }, { status: 500 });
    }
  },
};
