import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Switch, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import Ionicons from "@expo/vector-icons/Ionicons";
import { formatDate, formatDateTime, formatPrice, formatRideCount } from "@waselni/shared/format";
import { validateRideInput } from "@waselni/shared/validation";
import { AppText, Banner, Button, Card, Chip, EmptyState, Field, Segmented, Stepper } from "../../../components/ui";
import PlaceInput from "../../../components/PlaceInput";
import DateTimeField from "../../../components/DateTimeField";
import PointPicker from "../../../components/PointPicker";
import RouteMap from "../../../components/RouteMap";
import RidePublished from "../../../components/RidePublished";
import DriverRequired from "../../../components/DriverRequired";
import { useAuth } from "../../../lib/auth";
import { distanceBetween, fetchRoute, formatDistance, formatDuration, geocode, hasCoordinates } from "../../../lib/geo";
import { mapsAvailable } from "../../../lib/maps";
import { api } from "../../../lib/session";
import { radius, spacing, useTheme } from "../../../theme";
import KeyboardScroll from "../../../components/KeyboardScroll";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";

const STEPS = ["route", "time", "price", "car", "review"];
const MAX_STOPS = 8;
const RULES = ["allowsSmoking", "allowsPets", "allowsMusic"];
const WEEK_DAYS = [0, 1, 2, 3, 4, 5, 6];

const emptyPlace = { name: "" };

// نقطة باسم وإحداثيات اختيارية. تغيير الاسم يدوياً يلغي الإحداثيات القديمة.
function renamed(place, name) {
  return place.name === name ? place : { name };
}

const placeOf = (location, name) => (hasCoordinates(location) ? { name, lat: location.lat, lng: location.lng } : { name });
const stopsOf = (ride) =>
  ride.stopPoints?.length ? ride.stopPoints.map((stop) => ({ ...stop })) : (ride.stops || []).map((name) => ({ name }));

// نشر رحلة جديدة، أو تعديل رحلة منشورة (?edit=<id>) بالخطوات نفسها.
export default function NewRide() {
  const { edit } = useLocalSearchParams();
  const editId = typeof edit === "string" ? edit : "";
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { user } = useAuth();
  const query = useQuery({
    queryKey: ["ride", editId],
    queryFn: () => api.get(`/api/rides/${editId}`),
    enabled: Boolean(editId),
  });

  // نشر رحلة جديدة يتطلب رخصة موثّقة. تعديل رحلة منشورة سابقاً غير مشروط.
  if (!editId) {
    const status = user?.driverVerification?.status || "none";
    if (!user?.isVerifiedDriver && status !== "approved") {
      return (
        <>
          <Stack.Screen options={{ title: t("driverGate.screenTitle") }} />
          <DriverRequired status={status} note={user?.driverVerification?.note || ""} />
        </>
      );
    }
    return <RideWizard />;
  }
  if (query.isPending) return <ActivityIndicator color={colors.brand} style={{ marginTop: spacing.xxl }} />;
  if (query.isError) {
    return (
      <EmptyState icon="cloud-offline-outline" title={query.error.message}>
        <Button title={t("common.retry")} variant="secondary" onPress={() => query.refetch()} />
      </EmptyState>
    );
  }
  // الحالة تُهيَّأ من الرحلة مرة واحدة عند أول رسم، فلا إعادة تعبئة تمحو ما يكتبه السائق.
  return <RideWizard editRide={query.data.ride} />;
}

// نشر رحلة بالخطوات كما في الموقع (apps/web/app/components/RideForm.js).
function RideWizard({ editRide = null }) {
  const router = useRouter();
  const editing = Boolean(editRide);
  const { t } = useTranslation();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  // بعد النشر أو حفظ التعديل: { ride, count, edited } تعرضها شاشة النجاح.
  const [done, setDone] = useState(null);
  const [picker, setPicker] = useState(null); // { target: "from" | "to" | index }

  const [from, setFrom] = useState(() => (editRide ? placeOf(editRide.fromLocation, editRide.from) : emptyPlace));
  const [to, setTo] = useState(() => (editRide ? placeOf(editRide.toLocation, editRide.to) : emptyPlace));
  const [stops, setStops] = useState(() => (editRide ? stopsOf(editRide) : []));
  // المسار محسوب لنقاط معيّنة (key)، فلا يبقى مسار قديم بعد تغيير نقطة.
  const [routeState, setRouteState] = useState(null);

  const [date, setDate] = useState(() => (editRide ? new Date(editRide.date) : null));
  const [arrival, setArrival] = useState(() => (editRide?.expectedArrival ? new Date(editRide.expectedArrival) : null));
  const [tripType, setTripType] = useState(editRide?.tripType || "one-way");
  const [returnDate, setReturnDate] = useState(() => (editRide?.returnDate ? new Date(editRide.returnDate) : null));
  const [repeat, setRepeat] = useState(false);
  const [repeatDays, setRepeatDays] = useState([]);
  const [repeatEnd, setRepeatEnd] = useState(null);

  const [seats, setSeats] = useState(editRide?.seats || 3);
  const [price, setPrice] = useState(editRide?.price != null ? String(editRide.price) : "");
  const [luggage, setLuggage] = useState(editRide?.luggageLimit ?? 1);

  const [car, setCar] = useState(() => ({
    carType: editRide?.carType || user?.vehicle?.type || "",
    carModel: editRide?.carModel || user?.vehicle?.model || "",
    carColor: editRide?.carColor || user?.vehicle?.color || "",
  }));
  const [rules, setRules] = useState({
    allowsSmoking: Boolean(editRide?.allowsSmoking),
    allowsPets: Boolean(editRide?.allowsPets),
    allowsMusic: editRide ? editRide.allowsMusic !== false : true,
  });
  const [womenOnly, setWomenOnly] = useState(Boolean(editRide?.womenOnly));
  const [bookingMode, setBookingMode] = useState(editRide?.bookingMode || "manual");
  const [waitlist, setWaitlist] = useState(editRide ? editRide.waitlistEnabled !== false : true);
  const [notes, setNotes] = useState(editRide?.notes || "");

  const canOfferWomenOnly = user?.gender === "female";

  // آخر المسارات المختلفة التي نشرها السائق، لإعادة نشرها بلمسة.
  const previous = useQuery({
    queryKey: ["my-rides", "recent"],
    queryFn: () => api.get("/api/rides/my-rides?limit=20"),
    select: (data) => {
      const seen = new Set();
      return (data.rides || [])
        .filter((ride) => {
          const key = `${ride.from}|${ride.to}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .slice(0, 3);
    },
  });

  const routePoints = useMemo(
    () =>
      [
        hasCoordinates(from) && { ...from, kind: "from" },
        ...stops.filter(hasCoordinates).map((stop) => ({ ...stop, kind: "stop" })),
        hasCoordinates(to) && { ...to, kind: "to" },
      ].filter(Boolean),
    [from, to, stops],
  );
  const routeKey = routePoints.map((point) => `${point.lat},${point.lng}`).join("|");
  const route = routeState?.key === routeKey ? routeState.result : null;
  const distanceKm = route?.distance
    ? route.distance / 1000
    : hasCoordinates(from) && hasCoordinates(to)
      ? distanceBetween(from, to) / 1000
      : 0;

  // المسار الفعلي على الطرق كلما تغيّرت النقاط المحددة.
  useEffect(() => {
    if (!hasCoordinates(from) || !hasCoordinates(to)) return undefined;
    let active = true;
    fetchRoute(routePoints).then((result) => {
      if (active) setRouteState({ key: routeKey, result });
    });
    return () => {
      active = false;
    };
  }, [routePoints, routeKey, from, to]);

  const estimate = useQuery({
    queryKey: ["price-estimate", Math.round(distanceKm)],
    queryFn: () => api.get(`/api/rides/price-estimate?distanceKm=${Math.round(distanceKm)}`, { auth: false }),
    enabled: step === 2 && distanceKm >= 1,
    staleTime: 5 * 60 * 1000,
  });
  const suggestion = estimate.data?.suggested ? estimate.data : null;

  function repeatRide(ride) {
    const point = (location, name) => (hasCoordinates(location) ? { name, lat: location.lat, lng: location.lng } : { name });
    setFrom(point(ride.fromLocation, ride.from));
    setTo(point(ride.toLocation, ride.to));
    setStops(
      ride.stopPoints?.length ? ride.stopPoints.map((stop) => ({ ...stop })) : (ride.stops || []).map((name) => ({ name })),
    );
    setSeats(ride.seats || 3);
    setPrice(ride.price != null ? String(ride.price) : "");
    setLuggage(ride.luggageLimit ?? 1);
    setCar({
      carType: ride.carType || car.carType,
      carModel: ride.carModel || car.carModel,
      carColor: ride.carColor || car.carColor,
    });
    setRules({
      allowsSmoking: Boolean(ride.allowsSmoking),
      allowsPets: Boolean(ride.allowsPets),
      allowsMusic: ride.allowsMusic !== false,
    });
    setWomenOnly(canOfferWomenOnly && Boolean(ride.womenOnly));
    setBookingMode(ride.bookingMode || "manual");
    setWaitlist(ride.waitlistEnabled !== false);
    setNotes(ride.notes || "");
  }

  function applyPick(target, place) {
    if (target === "from") setFrom(place);
    else if (target === "to") setTo(place);
    else setStops((current) => current.map((stop, index) => (index === target ? place : stop)));
    setPicker(null);
  }

  function payload() {
    return {
      from: from.name.trim(),
      to: to.name.trim(),
      // ISO حتى لا يفسّر الخادم الوقت المحلي بتوقيته هو.
      date: date ? date.toISOString() : "",
      expectedArrival: arrival ? arrival.toISOString() : null,
      tripType,
      returnDate: tripType === "round-trip" && returnDate ? returnDate.toISOString() : null,
      seats,
      price: price === "" ? NaN : Number(price),
      luggageLimit: luggage,
      ...(hasCoordinates(from) && hasCoordinates(to)
        ? { fromLocation: { lat: from.lat, lng: from.lng }, toLocation: { lat: to.lat, lng: to.lng } }
        : {}),
      stops: stops
        .filter((stop) => stop.name.trim())
        .map((stop) => (hasCoordinates(stop) ? { name: stop.name.trim(), lat: stop.lat, lng: stop.lng } : stop.name.trim())),
      carType: car.carType.trim(),
      carModel: car.carModel.trim(),
      carColor: car.carColor.trim(),
      ...rules,
      womenOnly: canOfferWomenOnly && womenOnly,
      bookingMode,
      waitlistEnabled: waitlist,
      notes: notes.trim(),
      ...(editing
        ? {}
        : {
            recurrence: {
              enabled: repeat,
              days: repeatDays,
              endDate: repeat && repeatEnd ? repeatEnd.toISOString() : null,
            },
          }),
    };
  }

  // يتحقق مما يخص الخطوة الحالية قبل الانتقال، بنفس رسائل الخادم حيث أمكن.
  async function next() {
    setError("");

    if (step === 0) {
      if (!from.name.trim() || !to.name.trim()) {
        setError(t("create.needRoute"));
        return;
      }
      if (from.name.trim().toLocaleLowerCase() === to.name.trim().toLocaleLowerCase()) {
        setError(t("create.sameRoute"));
        return;
      }
      // الأماكن المكتوبة بالاسم: نحاول إيجادها على الخريطة ليظهر المسار
      // ويُقترح السعر. إن لم تُعرف تُنشر الرحلة بالأسماء فقط.
      if (!hasCoordinates(from) || !hasCoordinates(to)) {
        setBusy(true);
        const [fromPoint, toPoint] = await Promise.all([
          hasCoordinates(from) ? from : geocode(from.name.trim()),
          hasCoordinates(to) ? to : geocode(to.name.trim()),
        ]);
        setBusy(false);
        if (fromPoint && toPoint) {
          setFrom((current) => ({ ...current, lat: fromPoint.lat, lng: fromPoint.lng }));
          setTo((current) => ({ ...current, lat: toPoint.lat, lng: toPoint.lng }));
        }
      }
    }

    if (step === 1) {
      if (!date) {
        setError(t("create.needDate"));
        return;
      }
      if (date <= new Date()) {
        setError(t("create.pastDate"));
        return;
      }
      if (arrival && arrival < date) {
        setError(t("create.arrivalBefore"));
        return;
      }
      if (tripType === "round-trip" && (!returnDate || returnDate <= date)) {
        setError(t("create.returnBefore"));
        return;
      }
      if (repeat && (repeatDays.length === 0 || !repeatEnd)) {
        setError(t("create.needRepeat"));
        return;
      }
      if (repeat && repeatEnd < new Date(date.getFullYear(), date.getMonth(), date.getDate())) {
        setError(t("create.repeatBefore"));
        return;
      }
    }

    if (step === 2 && (price === "" || !Number.isInteger(Number(price)) || Number(price) < 0)) {
      setError(t("create.badPrice"));
      return;
    }

    if (step === 3 && (!car.carType.trim() || !car.carModel.trim() || !car.carColor.trim())) {
      setError(t("create.needCar"));
      return;
    }

    setStep((current) => current + 1);
  }

  async function publish() {
    setError("");
    const body = payload();
    const validation = validateRideInput(body);
    if (validation.error) {
      setError(validation.error);
      return;
    }

    setBusy(true);
    try {
      if (editing) {
        const data = await api.patch(`/api/rides/${editRide._id}`, body);
        queryClient.invalidateQueries({ queryKey: ["ride", editRide._id] });
        queryClient.invalidateQueries({ queryKey: ["my-rides"] });
        queryClient.invalidateQueries({ queryKey: ["rides"] });
        setDone({ ride: { ...editRide, ...(data?.ride || {}), ...body }, count: 1, edited: true });
        return;
      }
      const data = await api.post("/api/rides", body);
      queryClient.invalidateQueries({ queryKey: ["my-rides"] });
      queryClient.invalidateQueries({ queryKey: ["rides"] });
      const count = data.rides?.length || 1;
      setDone({ ride: data.ride, count, edited: false });
    } catch (requestError) {
      if (requestError.code === "EMAIL_NOT_VERIFIED") {
        Alert.alert(t("booking.verifyTitle"), requestError.message, [
          { text: t("common.cancel"), style: "cancel" },
          { text: t("profile.verifyNow"), onPress: () => router.push("/confirm-email") },
        ]);
        return;
      }
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  const summary = [
    [0, t("create.route"), `${from.name} ← ${to.name}`],
    [1, t("create.departure"), date ? formatDateTime(date) : "—"],
    [1, t("create.tripType"), tripType === "round-trip" ? t("create.roundTrip") : t("create.oneWay")],
    [2, t("create.seats"), String(seats)],
    [2, t("create.pricePerSeat"), price === "" ? "—" : formatPrice(Number(price))],
    [3, t("create.car"), [car.carType, car.carModel, car.carColor].filter(Boolean).join(" · ")],
    [3, t("create.bookingMode"), bookingMode === "automatic" ? t("create.modeAutomatic") : t("create.modeManual")],
  ];

  if (done) {
    return (
      <>
        <Stack.Screen options={{ headerShown: false }} />
        <RidePublished
          ride={done.ride}
          count={done.count}
          edited={done.edited}
          onView={() => router.replace({ pathname: "/rides/[id]", params: { id: done.ride._id } })}
          onHome={() => router.dismissTo("/")}
        />
      </>
    );
  }

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.background }}>
      <Stack.Screen options={{ title: editing ? t("create.editTitle") : t("create.title") }} />
      <StepBar step={step} onGoTo={(target) => target < step && setStep(target)} />

      <KeyboardScroll
        contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl }}
        keyboardShouldPersistTaps="handled"
      >
        {step === 0 && (
          <>
            {!editing && previous.data?.length > 0 && (
              <Card>
                <AppText weight="bold">{t("create.repeatTitle")}</AppText>
                <AppText muted size={13}>
                  {t("create.repeatText")}
                </AppText>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                  {previous.data.map((ride) => (
                    <Chip key={ride._id} icon="time-outline" label={`${ride.from} ← ${ride.to}`} onPress={() => repeatRide(ride)} />
                  ))}
                </View>
              </Card>
            )}

            <Card>
              <AppText weight="bold" size={17}>
                {t("create.route")}
              </AppText>
              <AppText muted size={13}>
                {mapsAvailable ? t("create.routeHintMap") : t("create.routeHint")}
              </AppText>
              <PlaceRow
                label={t("search.from")}
                place={from}
                placeholder={t("create.fromPlaceholder")}
                onChange={(name) => setFrom((current) => renamed(current, name))}
                onMap={() => setPicker({ target: "from" })}
              />
              <PlaceRow
                label={t("search.to")}
                place={to}
                placeholder={t("create.toPlaceholder")}
                onChange={(name) => setTo((current) => renamed(current, name))}
                onMap={() => setPicker({ target: "to" })}
              />

              {stops.map((stop, index) => (
                <View key={index} style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.sm }}>
                  <View style={{ flex: 1 }}>
                    <PlaceRow
                      label={t("create.stopN", { n: index + 1 })}
                      place={stop}
                      placeholder={t("create.stopPlaceholder")}
                      onChange={(name) =>
                        setStops((current) => current.map((item, i) => (i === index ? renamed(item, name) : item)))
                      }
                      onMap={() => setPicker({ target: index })}
                    />
                  </View>
                  <Pressable
                    onPress={() => setStops((current) => current.filter((_, i) => i !== index))}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={t("create.removeStop")}
                    style={{ paddingBottom: 14 }}
                  >
                    <Ionicons name="trash-outline" size={20} color={colors.danger} />
                  </Pressable>
                </View>
              ))}
              {stops.length < MAX_STOPS && (
                <Button
                  title={t("create.addStop")}
                  icon="add"
                  variant="ghost"
                  onPress={() => setStops((current) => [...current, { name: "" }])}
                />
              )}
            </Card>

            {routePoints.length >= 2 && (
              <View style={{ gap: spacing.sm }}>
                <RouteMap points={routePoints} positions={route?.positions} />
                {route && (
                  <AppText muted size={13} center>
                    {formatDistance(route.distance)} · {formatDuration(route.duration)}
                  </AppText>
                )}
              </View>
            )}
          </>
        )}

        {step === 1 && (
          <Card>
            <AppText weight="bold" size={17}>
              {t("create.time")}
            </AppText>
            <DateTimeField
              label={t("create.departure")}
              value={date}
              onChange={setDate}
              minimumDate={new Date()}
              placeholder={t("create.pickTime")}
            />
            <DateTimeField
              label={`${t("create.arrival")} (${t("common.optional")})`}
              value={arrival}
              onChange={setArrival}
              minimumDate={date || new Date()}
              placeholder={
                route?.duration && date
                  ? t("create.arrivalSuggest", { time: formatDateTime(new Date(date.getTime() + route.duration * 1000)) })
                  : t("create.pickTime")
              }
              clearable
            />
            {!arrival && route?.duration && date ? (
              <Button
                title={t("create.useArrival")}
                variant="ghost"
                onPress={() => setArrival(new Date(date.getTime() + route.duration * 1000))}
              />
            ) : null}
            <Segmented
              label={t("create.tripType")}
              options={[
                ["one-way", t("create.oneWay")],
                ["round-trip", t("create.roundTrip")],
              ]}
              value={tripType}
              onChange={setTripType}
            />
            {tripType === "round-trip" && (
              <DateTimeField
                label={t("create.returnTime")}
                value={returnDate}
                onChange={setReturnDate}
                minimumDate={date || new Date()}
                placeholder={t("create.pickTime")}
              />
            )}
            {!editing && <ToggleRow label={t("create.repeat")} value={repeat} onChange={setRepeat} />}
            {repeat && (
              <View style={{ gap: spacing.md }}>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                  {WEEK_DAYS.map((day) => (
                    <Chip
                      key={day}
                      label={t(`create.day${day}`)}
                      selected={repeatDays.includes(day)}
                      onPress={() =>
                        setRepeatDays((current) =>
                          current.includes(day) ? current.filter((item) => item !== day) : [...current, day],
                        )
                      }
                    />
                  ))}
                </View>
                <DateTimeField
                  mode="date"
                  label={t("create.repeatUntil")}
                  value={repeatEnd}
                  onChange={setRepeatEnd}
                  minimumDate={date || new Date()}
                  placeholder={t("create.pickDate")}
                />
                <AppText muted size={13}>
                  {t("create.repeatHint")}
                </AppText>
              </View>
            )}
          </Card>
        )}

        {step === 2 && (
          <Card>
            <AppText weight="bold" size={17}>
              {t("create.seatsAndPrice")}
            </AppText>
            <Stepper label={t("create.seats")} value={seats} onChange={setSeats} min={1} max={8} />
            <Field
              label={t("create.pricePerSeat")}
              value={price}
              onChangeText={(value) => setPrice(value.replace(/[^\d]/g, ""))}
              keyboardType="number-pad"
              placeholder="0"
              ltr
              maxLength={9}
            />
            {suggestion && (
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.sm,
                  backgroundColor: colors.softBrand,
                  borderRadius: radius.md,
                  padding: spacing.md,
                }}
              >
                <View style={{ flex: 1 }}>
                  <AppText>
                    {t("create.suggested")} <AppText weight="bold">{formatPrice(suggestion.suggested)}</AppText>
                  </AppText>
                  <AppText muted size={12}>
                    {t("create.suggestedBasis", {
                      rides: formatRideCount(suggestion.samples),
                      distance: formatDistance(distanceKm * 1000),
                    })}
                  </AppText>
                </View>
                {Number(price) !== suggestion.suggested && (
                  <Button title={t("create.use")} variant="secondary" onPress={() => setPrice(String(suggestion.suggested))} />
                )}
              </View>
            )}
            <Stepper label={t("create.luggage")} value={luggage} onChange={setLuggage} min={0} max={5} />
            <Banner type="info" message={t("create.cashOnly")} />
          </Card>
        )}

        {step === 3 && (
          <>
            <Card>
              <AppText weight="bold" size={17}>
                {t("create.car")}
              </AppText>
              <Field
                label={t("create.carType")}
                value={car.carType}
                onChangeText={(carType) => setCar((current) => ({ ...current, carType }))}
                placeholder={t("create.carTypePlaceholder")}
              />
              <Field
                label={t("create.carModel")}
                value={car.carModel}
                onChangeText={(carModel) => setCar((current) => ({ ...current, carModel }))}
                placeholder="Toyota Corolla 2022"
              />
              <Field
                label={t("create.carColor")}
                value={car.carColor}
                onChangeText={(carColor) => setCar((current) => ({ ...current, carColor }))}
                placeholder={t("create.carColorPlaceholder")}
              />
            </Card>

            <Card>
              <AppText weight="bold" size={17}>
                {t("create.rules")}
              </AppText>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
                {RULES.map((rule) => (
                  <Chip
                    key={rule}
                    label={t(`create.${rule}`)}
                    icon={rules[rule] ? "checkmark" : undefined}
                    selected={rules[rule]}
                    onPress={() => setRules((current) => ({ ...current, [rule]: !current[rule] }))}
                  />
                ))}
                {canOfferWomenOnly && (
                  <Chip
                    label={t("create.womenOnly")}
                    icon={womenOnly ? "checkmark" : undefined}
                    selected={womenOnly}
                    onPress={() => setWomenOnly((value) => !value)}
                  />
                )}
              </View>

              <AppText weight="medium" size={14}>
                {t("create.bookingMode")}
              </AppText>
              {[
                ["manual", t("create.modeManual"), t("create.modeManualText")],
                ["automatic", t("create.modeAutomatic"), t("create.modeAutomaticText")],
              ].map(([value, title, text]) => {
                const selected = bookingMode === value;
                return (
                  <Pressable
                    key={value}
                    onPress={() => setBookingMode(value)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected }}
                    style={{
                      borderWidth: 1,
                      borderRadius: radius.md,
                      padding: spacing.md,
                      borderColor: selected ? colors.brand : colors.line,
                      backgroundColor: selected ? colors.softBrand : colors.surface,
                    }}
                  >
                    <AppText weight="bold" color={selected ? colors.brand : colors.foreground}>
                      {title}
                    </AppText>
                    <AppText muted size={13}>
                      {text}
                    </AppText>
                  </Pressable>
                );
              })}
              <ToggleRow label={t("create.waitlist")} value={waitlist} onChange={setWaitlist} />
              <Field
                label={`${t("create.notes")} (${t("common.optional")})`}
                value={notes}
                onChangeText={setNotes}
                placeholder={t("create.notesPlaceholder")}
                multiline
                maxLength={1000}
              />
            </Card>
          </>
        )}

        {step === 4 && (
          <Card>
            <AppText weight="bold" size={17}>
              {t("create.reviewTitle")}
            </AppText>
            {routePoints.length >= 2 && <RouteMap points={routePoints} positions={route?.positions} height={180} />}
            {summary.map(([target, label, value]) => (
              <View
                key={label}
                style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: spacing.xs, borderBottomWidth: 1, borderColor: colors.line }}
              >
                <AppText muted size={14} style={{ width: 110 }}>
                  {label}
                </AppText>
                <AppText weight="medium" style={{ flex: 1 }} numberOfLines={2}>
                  {value}
                </AppText>
                <Pressable onPress={() => setStep(target)} hitSlop={8} accessibilityRole="button">
                  <AppText size={13} weight="bold" color={colors.brand}>
                    {t("create.edit")}
                  </AppText>
                </Pressable>
              </View>
            ))}
            {stops.some((stop) => stop.name.trim()) && (
              <AppText muted size={14}>
                {t("rides.via", { stops: stops.map((stop) => stop.name.trim()).filter(Boolean).join("، ") })}
              </AppText>
            )}
            {repeat && repeatEnd && (
              <Banner type="info" message={t("create.repeatSummary", { date: formatDate(repeatEnd) })} />
            )}
          </Card>
        )}

        <Banner message={error} />
      </KeyboardScroll>

      <View
        style={{
          flexDirection: "row",
          gap: spacing.sm,
          padding: spacing.lg,
          // أزرار النظام السفلية (التنقل بالأزرار) تغطي الشريط بدون هذا الهامش.
          paddingBottom: Math.max(insets.bottom, spacing.lg),
          borderTopWidth: 1,
          borderColor: colors.line,
          backgroundColor: colors.surface,
        }}
      >
        {step > 0 && (
          <Button title={t("create.previous")} variant="secondary" onPress={() => setStep(step - 1)} disabled={busy} style={{ flex: 1 }} />
        )}
        <Button
          title={step === STEPS.length - 1 ? (editing ? t("create.saveChanges") : t("create.publish")) : t("create.next", { step: t(`create.step_${STEPS[step + 1]}`) })}
          onPress={step === STEPS.length - 1 ? publish : next}
          loading={busy}
          style={{ flex: 2 }}
        />
      </View>

      {picker && (
        <PointPicker
          title={
            picker.target === "from"
              ? t("create.pickFrom")
              : picker.target === "to"
                ? t("create.pickTo")
                : t("create.pickStop")
          }
          kind={typeof picker.target === "number" ? "stop" : picker.target}
          initial={picker.target === "from" ? from : picker.target === "to" ? to : stops[picker.target]}
          onPick={(place) => applyPick(picker.target, place)}
          onClose={() => setPicker(null)}
        />
      )}
    </KeyboardAvoidingView>
  );
}

// اسم المكان مع اقتراحات، وزر لتحديده على الخريطة (نسخة التطوير فقط).
function PlaceRow({ label, place, placeholder, onChange, onMap }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={{ gap: 2 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: spacing.sm }}>
        <View style={{ flex: 1 }}>
          <PlaceInput label={label} value={place.name} onChange={onChange} placeholder={placeholder} />
        </View>
        {mapsAvailable && (
          <Pressable
            onPress={onMap}
            accessibilityRole="button"
            accessibilityLabel={t("create.onMap")}
            style={{
              width: 50,
              height: 50,
              borderRadius: radius.md,
              backgroundColor: hasCoordinates(place) ? colors.brand : colors.softBrand,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="map-outline" size={22} color={hasCoordinates(place) ? colors.onBrand : colors.brand} />
          </Pressable>
        )}
      </View>
      {mapsAvailable && hasCoordinates(place) && (
        <AppText size={12} color={colors.success}>
          {t("create.pinned")}
        </AppText>
      )}
    </View>
  );
}

function ToggleRow({ label, value, onChange }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.md }}>
      <AppText style={{ flex: 1 }}>{label}</AppText>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ true: colors.brand, false: colors.lineStrong }}
        thumbColor={colors.surface}
      />
    </View>
  );
}

function StepBar({ step, onGoTo }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: spacing.xs }}>
      {STEPS.map((key, index) => {
        const done = index < step;
        const current = index === step;
        return (
          <Pressable
            key={key}
            onPress={() => onGoTo(index)}
            disabled={!done}
            accessibilityRole="button"
            accessibilityLabel={t(`create.step_${key}`)}
            style={{ flex: 1, alignItems: "center", gap: 4 }}
          >
            <View
              style={{
                width: 28,
                height: 28,
                borderRadius: 14,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: done || current ? colors.brand : colors.surface2,
                borderWidth: current ? 0 : 1,
                borderColor: colors.line,
              }}
            >
              {done ? (
                <Ionicons name="checkmark" size={16} color={colors.onBrand} />
              ) : (
                <AppText size={13} weight="bold" color={current ? colors.onBrand : colors.muted} style={{ lineHeight: 18 }}>
                  {index + 1}
                </AppText>
              )}
            </View>
            <AppText size={11} color={current ? colors.brand : colors.muted} numberOfLines={1}>
              {t(`create.step_${key}`)}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
