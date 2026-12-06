/** Default slot when DELIVERY_SLOT_MINUTES is unset or invalid. */
const DEFAULT_SLOT_MINUTES = 60;

const slotFromEnv = () => {
  const raw = process.env.DELIVERY_SLOT_MINUTES;
  const minutes = raw ? Number(raw) : Number.NaN;
  return (Number.isFinite(minutes) && minutes >= 0 ? minutes : DEFAULT_SLOT_MINUTES) * 60_000;
};

/**
 * When an anonymous question or Psst! reaches the giftee: the next full slot (an hour by default), not the moment it was
 * sent. An exact time would tell who was on their phone. Hour slots match full hours in every whole-hour time zone.
 * `DELIVERY_SLOT_MINUTES=0` delivers at once, for CI's family round and local development.
 */
export const deliveryTime = (now: Date, slotMs = slotFromEnv()): Date =>
  slotMs === 0 ? now : new Date(Math.ceil(now.getTime() / slotMs) * slotMs);
