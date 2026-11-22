import SiteSetting from "@/app/models/SiteSetting";
import { BANNER_INTERVAL_DEFAULT } from "@waselni/shared/validation";

const INTERVAL_KEY = "banner-interval";

export async function getBannerInterval() {
  const setting = await SiteSetting.findOne({ key: INTERVAL_KEY }).lean();
  return Number(setting?.value) || BANNER_INTERVAL_DEFAULT;
}

export function setBannerInterval(seconds) {
  return SiteSetting.findOneAndUpdate(
    { key: INTERVAL_KEY },
    { $set: { value: seconds } },
    { upsert: true, returnDocument: "after" },
  );
}
