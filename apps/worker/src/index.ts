import { QUEUE_NAMES } from "@acadia/types";

console.log("[worker] shell initialized. Queues registered:", Object.values(QUEUE_NAMES).join(", "));

// TODO: <Connect Redis/BullMQ, MongoDB/Mongoose, and register queue processors & nightly schedules>
