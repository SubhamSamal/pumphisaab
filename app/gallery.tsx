import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { View } from "react-native";
import {
  AutoTag,
  AutoValueRow,
  Banner,
  BellButton,
  BottomNav,
  BottomSheet,
  Button,
  CalendarCell,
  CalendarLegend,
  ChamberHeader,
  ChamberRow,
  Card,
  Chip,
  ChipGroup,
  DateStepper,
  DifferenceBars,
  type DifferenceBar,
  DifferenceValue,
  DipInput,
  Divider,
  EmptyState,
  ErrorState,
  FlagNote,
  Fold,
  Icon,
  InfoChip,
  KeyValueRow,
  ListItem,
  LogoMark,
  NumericInput,
  PartHeader,
  PriceChip,
  ProductTag,
  RowInput,
  SaveIndicator,
  ScreenBody,
  ScreenHeader,
  SegmentedControl,
  SideRail,
  Skeleton,
  StatusPill,
  StepList,
  StepTabs,
  StickyActionBar,
  SuggestList,
  SummaryGroup,
  SelectField,
  CheckRow,
  Text,
  TextField,
  Toast,
  ToggleRow,
  Wordmark,
  useIsWide,
  type DayResult,
  type IconName,
  type NavItem,
} from "@/components/ui";
import { AlertCard } from "@/features/alerts/AlertCard";
import { NozzleChecks } from "@/features/dashboard/NozzleChecks";
import { TrendDayRow } from "@/features/dashboard/TrendDayRow";
import { SAMPLE_SCREENS, SampleScreen } from "@/features/gallery/SampleScreen";
import { fmtRupees } from "@/lib/format";
import { useTheme } from "@/theme/ThemeProvider";

/**
 * Developer-only component gallery (decision D8). Every design-system component in its states,
 * using the canvas sample data (Shree Lokanath, 01 Oct 2026). Compare against docs/design/.
 */
export default function Gallery() {
  const { screen } = useLocalSearchParams<{ screen?: string }>();
  if (!__DEV__) return <Redirect href="/" />;
  return screen ? <SampleScreen name={screen} /> : <GalleryContent />;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-12 border-t border-border pt-16">
      <Text variant="title" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Label({ children }: { children: string }) {
  return (
    <Text variant="label" tone="muted">
      {children}
    </Text>
  );
}

const ICONS: IconName[] = [
  "today", "rupee", "truck", "dashboard", "user", "bell", "lock", "unlock", "check", "chevronRight",
  "chevronLeft", "chevronDown", "warning", "error", "close", "plus", "minus", "clock", "history", "edit",
  "upload", "message", "offline", "signOut", "calendar", "search", "info", "arrowRight", "retry", "drop",
  "sliders", "send", "wallet", "flag", "gauge", "phone",
];

const CAL: { d: number; r: DayResult; today?: boolean }[] = [
  { d: 0, r: "blank" }, { d: 0, r: "blank" }, { d: 1, r: "matched" }, { d: 2, r: "matched" },
  { d: 3, r: "late" }, { d: 4, r: "notMatched" }, { d: 5, r: "notSent" },
  { d: 6, r: "matched" }, { d: 7, r: "matched", today: true },
];

function GalleryContent() {
  const router = useRouter();
  const wide = useIsWide();
  const { preference, setPreference } = useTheme();
  const [closing, setClosing] = useState("48890");
  const [amount, setAmount] = useState("121600");
  const [vehicle, setVehicle] = useState("OD05AB1234");
  const [attendants, setAttendants] = useState(["Ramesh", "Suresh"]);
  const [shift, setShift] = useState<"A" | "B" | "C">("B");
  const [testing, setTesting] = useState(true);
  const [sheet, setSheet] = useState(false);
  const [navActive, setNavActive] = useState("index");

  const nav = (keys: [string, string, IconName][]): NavItem[] =>
    keys.map(([key, label, icon]) => ({ key, label, icon, active: navActive === key, onPress: () => setNavActive(key) }));
  const managerNav = nav([["index", "Today", "today"], ["slips", "Slips", "slip"], ["tanker", "Tanker", "truck"], ["profile", "Profile", "user"]]);
  const ownerNav = nav([["index", "Today", "today"], ["slips", "Slips", "slip"], ["tanker", "Tanker", "truck"], ["dashboard", "Dashboard", "dashboard"], ["profile", "Profile", "user"]]);

  return (
    <>
      <ScreenHeader title="Component gallery" wide={wide} onBack={() => (router.canGoBack() ? router.back() : router.replace("/"))} />
      <ScreenBody>
        <Banner tone="info" title="Developer only">
          Not in the real app. Switch theme here to check every component in light and dark.
        </Banner>
        <SegmentedControl
          options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "auto", label: "Auto" }] as const}
          value={preference}
          onChange={setPreference}
        />

        <Section title="Whole screens with sample data">
          <View className="flex-row flex-wrap gap-8">
            {SAMPLE_SCREENS.map((n) => (
              <Button key={n} label={n} size="M" variant="secondary" onPress={() => router.push({ pathname: "/gallery", params: { screen: n } })} />
            ))}
          </View>
        </Section>

        <Section title="Logo">
          <View className="flex-row items-center gap-16">
            <LogoMark />
            <LogoMark size={48} />
          </View>
          <Wordmark />
        </Section>

        <Section title="Type scale">
          <Text variant="display">₹10,17,142</Text>
          <Text variant="title">Shift B readings</Text>
          <Text variant="heading">Opening dip</Text>
          <Text variant="body">Type 8 closing readings, one after another.</Text>
          <Text variant="label" tone="secondary">IOCL report stock</Text>
          <Text variant="caption" tone="muted">Open 48,210.00</Text>
          <Text variant="number-input">14,820 L</Text>
          <Text variant="number-inline">3,180 L × ₹90.00</Text>
          <Text variant="body" slashedZero>OD05AB1234 · OD02CD9087</Text>
        </Section>

        <Section title="Icons">
          <View className="flex-row flex-wrap gap-12">
            {ICONS.map((n) => (
              <Icon key={n} name={n} />
            ))}
          </View>
        </Section>

        <Section title="Buttons">
          <Button label="Review and submit" />
          <Button label="Save tanker" variant="secondary" />
          <Button label="Saving…" loading />
          <Button label="Finish 4 more sections to submit" disabled />
          <Button label="Unlock day" variant="destructive" icon="unlock" />
          <View className="flex-row flex-wrap gap-8">
            <Button label="Confirm" size="M" />
            <Button label="Add note" size="M" variant="secondary" icon="message" />
            <Button label="Change" size="M" variant="ghost" />
          </View>
        </Section>

        <Section title="Pills, tags, chips">
          <View className="flex-row flex-wrap gap-8">
            <StatusPill status="draft" />
            <StatusPill status="submitted" />
            <StatusPill status="locked" />
            <StatusPill status="matched" />
            <StatusPill status="notMatched" />
            <StatusPill status="flag" label="1 flag" />
          </View>
          <View className="flex-row flex-wrap items-center gap-8">
            <ProductTag product="HSD" />
            <ProductTag product="MS" />
            <ProductTag product="HSD" suffix="A" />
            <AutoTag />
            <PriceChip product="HSD" price="₹90.00" />
            <PriceChip product="MS" price="₹101.00" />
          </View>
        </Section>

        <Section title="Difference (sign rule)">
          <Label>Loss is negative, red, true minus. Excess amber. Zero green.</Label>
          <DifferenceValue value="-1250" unit="rupees" />
          <DifferenceValue value="300" unit="rupees" />
          <DifferenceValue value="0" unit="rupees" />
          <DifferenceValue value="-42" unit="litres" percentOf="8000" />
          <DifferenceValue value="-30" unit="litres" withinLimit />
          <DifferenceValue value="-42" unit="litres" hideWord />
          <DifferenceValue value="-1250" unit="rupees" look="inline" />
          <DifferenceValue value="-1250" unit="rupees" look="big" />
        </Section>

        <Section title="Number inputs">
          <NumericInput
            label="Shift A · 6 AM to 2 PM"
            value={amount}
            onChangeText={setAmount}
            unit="₹"
            formatted={/^\d+(\.\d+)?$/.test(amount) ? fmtRupees(amount, "input").replace("₹", "") : undefined}
          />
          <NumericInput label="Shift C · 10 PM to 6 AM" value="" unit="₹" placeholder="After the shift ends" />
          <NumericInput label="IOCL report stock" value="14900" unit="L" warning helper="Dip is 80 L less than the IOCL report." />
          <NumericInput label="Closing dip reading" value="1714" unit="cm" error="This tank only goes up to 210.0 cm. Did you mean 171.4?" />
          <NumericInput label="Disabled" value="" unit="₹" disabled helper="Opens after Shift A is done." />
          <NumericInput label="PhonePe today" value="254000" formatted="₹2,54,000" auto />
          <AutoValueRow label="Dip in litres" value="13,870.76 L" />
        </Section>

        <Section title="Text fields">
          <TextField label="Vehicle number" value={vehicle} onChangeText={setVehicle} vehicle />
          <TextField label="Slip number" value="4471" error="Slip 4471 is already saved for Mahanadi Coalfields. Check the slip number." />
        </Section>

        <Section title="Dip input">
          <DipInput cm="128.5" litres="13,870.76 L" reference="Last night's closing dip: 128.5 cm" />
          <DipInput label="Closing dip reading" cm="1714" error="This tank only goes up to 210.0 cm. Did you mean 171.4?" />
          <FlagNote emphasis="Check the dip once more.">Dip is 80 L less than the IOCL report.</FlagNote>
        </Section>

        <Section title="One number per line (meters, money, dips)">
          <RowInput label="HSD-3" sub={"Opening 6,90,407.87\nSold 410 L"} value={closing} onChangeText={setClosing} />
          <RowInput label="HSD-4" sub="Opening 11,11,218.79" value="1111118.79" onChangeText={() => {}} error="Less than the opening. Look at HSD-4 again." />
          <RowInput label="Cash in the drawer" sub="Notes and coins, all of it" unit="₹" value="0" onChangeText={() => {}} />
          <RowInput label="Diesel tank" sub="23 Dec, 6 AM: 114.8 cm" unit="cm" value="" onChangeText={() => {}} />
        </Section>

        <Section title="Tanker chambers">
          <ChamberHeader />
          <ChamberRow no={1} litres="4000" dipBefore="59.8" dipAfter="91.7" rise="3,999.99 L" short="short 0.01 L" />
          <ChamberRow no={2} litres="4000" dipBefore="91.7" dipAfter="122.2" rise="3,985.55 L" short="short 14.46 L" shortWarn />
          <ChamberRow no={3} litres="" dipBefore="" dipAfter="" />
          <View className="flex-row flex-wrap gap-8">
            <InfoChip label="Selling" value="₹101.74" />
            <InfoChip label="Margin" value="₹2.60" onPress={() => {}} />
            <InfoChip label="Margin" value="not set" tone="warning" />
          </View>
        </Section>

        <Section title="Numbered parts (Tanker)">
          <PartHeader number={1} title="Cash" done />
          <PartHeader number={2} title="Paytm, card, XtraPower, bank" />
          <PartHeader number={3} title="Credit slips" right={<Text variant="number-inline">₹1,65,935</Text>} />
        </Section>

        <Section title="Fuel trend chart (Dashboard)">
          <GalleryBars />
        </Section>

        <Section title="Nozzle checks (Dashboard)">
          <NozzleChecks
            groups={[
              {
                nozzleId: "ms3",
                label: "MS-3",
                product: "MS",
                flaggedCount: 1,
                checks: [
                  { date: "2026-10-21", shift: "A", nozzleId: "ms3", label: "MS-3", product: "MS", meterLitres: "5.00", measuredLitres: "5.25", error: "0.25", errorPercent: "5.00", flagged: true, who: "Ramesh" },
                  { date: "2026-10-20", shift: "B", nozzleId: "ms3", label: "MS-3", product: "MS", meterLitres: "5.00", measuredLitres: "5.02", error: "0.02", errorPercent: "0.40", flagged: false, who: "Suresh" },
                ],
              },
              {
                nozzleId: "hsd3",
                label: "HSD-3",
                product: "HSD",
                flaggedCount: 1,
                checks: [
                  { date: "2026-10-21", shift: "A", nozzleId: "hsd3", label: "HSD-3", product: "HSD", meterLitres: "5.00", measuredLitres: "4.90", error: "-0.10", errorPercent: "-2.00", flagged: true, who: null },
                ],
              },
            ]}
          />
        </Section>

        <Section title="Owner alert (bell)">
          <AlertCard
            alert={{
              id: "g1",
              dayId: "g1",
              businessDate: "2026-12-20",
              who: "Ramesh",
              lastChangeAt: "2026-12-23T10:35:00Z",
              seenAt: null,
              changes: [
                { key: "1", label: "Shift A · Paytm", unit: "RS", old: "150490.00", new: "145490.00" },
                { key: "2", label: "Shift C · HSD-3 closing meter", unit: "METER", old: "48210.50", new: "48260.50" },
                { key: "3", label: "Shift B · credit slip 5650, Test Transport and Logistics", unit: "RS", old: null, new: "15000.00" },
                { key: "4", label: "HSD-1 closing dip", unit: "CM", old: "123.4", new: "122.9" },
                { key: "5", label: "Shift A · who was on HSD-3", unit: "TEXT", old: "Ramesh", new: "Suresh" },
                { key: "6", label: "Shift B · Paytm", unit: "RS", old: "9000.00", new: "9100.00" },
              ],
            }}
            onSeen={() => {}}
            onOpen={() => {}}
          />
          <AlertCard
            alert={{
              id: "g2",
              dayId: "g2",
              businessDate: "2026-12-21",
              who: "Ramesh",
              lastChangeAt: "2026-12-23T10:35:00Z",
              seenAt: "2026-12-23T11:00:00Z",
              changes: [{ key: "1", label: "Shift A · HSD-3 opening meter (copied from the shift before)", unit: "METER", old: "48210.50", new: "48260.50" }],
            }}
            onOpen={() => {}}
          />
        </Section>

        <Section title="Fuel trend day (Dashboard)">
          <TrendDayRow
            row={{
              dayId: "g1",
              date: "2026-10-01",
              submitted: true,
              cells: [
                { product: "HSD", soldAsPerTank: "9000.00", soldAsPerMeters: "8990.00", difference: "-10.00", rupees: "-1017.40", withinLimit: true },
                { product: "MS", soldAsPerTank: "385.89", soldAsPerMeters: "359.31", difference: "-26.58", rupees: "-2925.66", withinLimit: false },
              ],
            }}
            onPress={() => {}}
          />
          <TrendDayRow
            row={{
              dayId: "g2",
              date: "2026-10-20",
              submitted: false,
              cells: [
                { product: "HSD", soldAsPerTank: null, soldAsPerMeters: "4200.00", difference: null, rupees: null, withinLimit: null },
                { product: "MS", soldAsPerTank: "250.00", soldAsPerMeters: "254.00", difference: "4.00", rupees: "440.28", withinLimit: false },
              ],
            }}
            onPress={() => {}}
          />
        </Section>

        <Section title="Date stepper">
          <DateStepper label="Thu, 01 Oct 2026" caption="Today" canNext={false} />
          <DateStepper label="Tue, 15 Sep 2026" caption="16 days ago" />
        </Section>

        <Section title="Steps (Today, Shift)">
          <StepList
            steps={[
              { key: "A", title: "Shift A", detail: "₹1,48,220 received", done: true, right: <DifferenceValue value="0" unit="rupees" look="inline" />, onPress: () => {} },
              { key: "B", title: "Shift B", detail: "Money left", detailSaved: "Meters saved", done: false, next: true, onPress: () => {} },
              { key: "C", title: "Shift C", detail: "Meters, then cash, Paytm, cards", done: false, onPress: () => {} },
              { key: "D", title: "Finish the day", detail: "Tank dips, tanker, send", done: false, onPress: () => {} },
            ]}
          />
          <StepTabs tabs={[{ value: "a", label: "Meters", done: true }, { value: "b", label: "Money" }]} value="b" onChange={() => {}} />
          <Fold label="More: bank transfer, cash at start">
            <Text>Inside the fold.</Text>
          </Fold>
          <View className="flex-row flex-wrap gap-16">
            <SaveIndicator state="saved" />
            <SaveIndicator state="saving" />
            <SaveIndicator state="offline" />
            <SaveIndicator state="offline" waiting={3} />
          </View>
        </Section>

        <Section title="Choices">
          <Label>Attendant chips</Label>
          <ChipGroup>
            {["Ramesh", "Suresh", "Bikash"].map((n) => (
              <Chip
                key={n}
                label={n}
                selected={attendants.includes(n)}
                onPress={() => setAttendants((a) => (a.includes(n) ? a.filter((x) => x !== n) : [...a, n]))}
              />
            ))}
          </ChipGroup>
          <SegmentedControl options={[{ value: "A", label: "A" }, { value: "B", label: "B" }, { value: "C", label: "C" }] as const} value={shift} onChange={setShift} />
          <ToggleRow label="Testing done this shift?" helper="5 L measure check" value={testing} onChange={setTesting} />
        </Section>

        <Section title="Banners">
          <Banner tone="danger" title="Yesterday (01 Oct) isn't submitted" action={<Button label="Open 01 Oct" size="M" variant="secondary" />}>
            You can fill today, but you can submit it only after 01 Oct.
          </Banner>
          <Banner tone="warning" title="Offline" icon="offline">
            No internet. Keep typing. Your numbers are kept on this phone.
          </Banner>
          <Banner tone="success" title="01 Oct submitted">
            The owner has been told.
          </Banner>
          <Banner tone="info" title="Note from owner on Shift B sales" icon="message">
            Please check PhonePe for 2 PM to 10 PM.
          </Banner>
        </Section>

        <Section title="Cards and rows">
          <Card tone="summary">
            <View className="flex-row items-center justify-between">
              <Text variant="heading">Shift B</Text>
              <DifferenceValue value="-1250" unit="rupees" />
            </View>
            <KeyValueRow label="Should have" value="₹4,02,350" />
            <KeyValueRow label="Cash" value="₹1,48,600" indent />
            <KeyValueRow label="Cash paid out (expenses)" value="₹2,950" indent />
            <Divider />
            <KeyValueRow label="Received" value="₹4,01,100" big />
          </Card>
          <SelectField label="Nozzle tested" value="2" options={[{ value: "1", label: "MS-3" }, { value: "2", label: "HSD-3" }]} onChange={() => {}} />
          <View>
            <CheckRow label="Ramesh" checked onPress={() => {}} />
            <CheckRow label="Suresh" checked={false} onPress={() => {}} />
            <CheckRow label="Mahesh (saving…)" checked busy onPress={() => {}} />
          </View>
          <SummaryGroup tone="red" title="Fix these to submit" lines={[{ text: "Sales: tap Done on Shift C", onPress: () => {} }]} />
          <SummaryGroup tone="yellow" title="Minor: the owner will see these" lines={[{ text: "MS-3 sold nothing today.", onPress: () => {} }]} />
          <SummaryGroup tone="green" title="Checks passed" lines={[{ text: "Shift A money matched (within ₹100)" }]} />
          <SuggestList
            items={[
              { id: "1", label: "ABC Traders", selected: true },
              { id: "2", label: "ABCD Logistics" },
            ]}
            onPick={() => {}}
            addLabel="Add “ABCDE” as a new company"
            onAdd={() => {}}
          />
          <View>
            <ListItem title="Mahanadi Coalfields" detail="OD05AB1234 · Slip 4471 · HSD 320 L" icon="wallet" right="₹28,800" slashedZeroDetail />
            <ListItem title="Bakshis" detail="From Shift B cash" warning="More than the ₹300 daily limit" right="₹500" onPress={() => {}} />
            <ListItem title="Diesel short 42 L" detail="01 Oct · Tank vs meters" icon="warning" iconTone="danger" onPress={() => {}} />
            <ListItem title="Shift C excess ₹300" detail="01 Oct · Sales" icon="flag" iconTone="warning" onPress={() => {}} />
          </View>
        </Section>

        <Section title="Calendar">
          <View className="flex-row gap-[6px]">
            {CAL.slice(0, 7).map((c, i) => (
              <CalendarCell key={i} day={c.d} result={c.r} today={c.today} />
            ))}
          </View>
          <View className="flex-row gap-[6px]">
            {[...CAL.slice(7), ...Array.from({ length: 5 }, () => ({ d: 0, r: "blank" as DayResult, today: false }))].map((c, i) => (
              <CalendarCell key={i} day={c.d} result={c.r} today={c.today} />
            ))}
          </View>
          <CalendarLegend />
        </Section>

        <Section title="States">
          <Skeleton height={64} />
          <Skeleton height={64} width="70%" />
          <EmptyState
            icon="wallet"
            title="No credit slips yet"
            body="When a company vehicle fills on credit, add its slip here."
            action={{ label: "Add credit slip", onPress: () => {} }}
            secondary={{ label: "No credit today", onPress: () => {} }}
          />
          <ErrorState title="Couldn't load sales" body="Check the internet. Nothing you typed is lost." onRetry={() => {}} />
          <Toast message="Opening dip done" />
          <Toast message="Couldn't save. Check the internet." tone="error" onDismiss={() => {}} />
        </Section>

        <Section title="Bottom sheet">
          <Button label="Open sheet" variant="secondary" size="M" onPress={() => setSheet(true)} />
        </Section>

        <Section title="Navigation">
          <View className="flex-row items-center gap-16">
            <BellButton />
            <BellButton count={2} />
            <BellButton count={12} />
          </View>
          <Label>Manager</Label>
          <BottomNav items={managerNav} />
          <Label>Owner</Label>
          <BottomNav items={ownerNav} />
          <Label>Web rail (1024 px and wider)</Label>
          <View className="h-[420px] flex-row">
            <SideRail items={ownerNav} />
          </View>
        </Section>

        <Section title="Sticky action bar">
          <StickyActionBar note={<SaveIndicator state="offline" waiting={3} />}>
            <Button label="Done · Next: Tanker" />
          </StickyActionBar>
        </Section>
      </ScreenBody>

      <BottomSheet visible={sheet} onClose={() => setSheet(false)}>
        <Text variant="heading">Change MS-A opening?</Text>
        <KeyValueRow label="Shift A closed at" value="19,884.00" />
        <KeyValueRow label="You typed" value="19,850.00" />
        <Text variant="body" tone="secondary">
          Only do this if the meter was replaced or repaired. The owner has to approve it. You can keep working until then.
        </Text>
        <Button label="Send to owner" onPress={() => setSheet(false)} />
        <Button label="Keep 19,884.00" variant="secondary" onPress={() => setSheet(false)} />
      </BottomSheet>
    </>
  );
}

/** 30 sample days for the fuel trend chart: shorts, an excess, within-limit days, not submitted, gaps. */
function GalleryBars() {
  const values = ["-12.4", "-8", null, "-26.58", "3.2", "-1", "-0.5", null, null, "-15", "-9.8", "4", "-2", "-18", "-11", "0", "-6", "-30.1", null, "-7", "-3", "1.5", "-22", "-14", "-9", "-5", "-12", null, "-4", "-10"];
  const bars: DifferenceBar[] = values.map((v, i) => ({
    key: String(i),
    value: v,
    tone: v === null ? "empty" : i >= 27 ? "muted" : Math.abs(Number(v)) <= 1 ? "matched" : v.startsWith("-") ? "loss" : "excess",
    label: `Day ${i + 1}`,
  }));
  const [picked, setPicked] = useState<string | null>("17");
  return <DifferenceBars bars={bars} selectedKey={picked} onSelect={setPicked} startLabel="22 Sep" endLabel="Today" topLabel="+31 L" bottomLabel="−31 L" />;
}
