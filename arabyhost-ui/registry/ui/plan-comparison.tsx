"use client"

import * as React from "react"
import { CheckIcon, MinusIcon } from "lucide-react"

import { buttonVariants } from "@/components/ui/button"
import { type Locale } from "@/lib/domain-name"
import { cn } from "@/lib/utils"

type BillingPeriod = "monthly" | "yearly"

type HostingPlan = {
  id: string
  name: string
  /** A few words under the name. */
  about?: string
  /** What is charged each month, or once for the whole year. */
  price: Record<BillingPeriod, number>
  /** One value for each feature id: true, false, or what to write. */
  features: Readonly<Record<string, boolean | string | number>>
}

type PlanFeature = {
  id: string
  label: string
  /** Features with the same group stand under one heading. */
  group?: string
}

type PlanComparisonLabels = {
  caption: string
  period: string
  monthly: string
  yearly: string
  perMonth: string
  perYear: string
  /** The yearly price spread over twelve months. */
  spread: (price: string) => string
  /** Shown only when the numbers give one. */
  saving: (percent: string) => string
  choose: string
  current: string
  yes: string
  no: string
  plan: string
}

const LABELS: Record<Locale, PlanComparisonLabels> = {
  en: {
    caption: "Compare the plans",
    period: "Pay",
    monthly: "Monthly",
    yearly: "Yearly",
    perMonth: "a month",
    perYear: "a year",
    spread: (price) => `${price} a month, paid once a year`,
    saving: (percent) => `${percent} less than paying monthly`,
    choose: "Choose",
    current: "Your plan",
    yes: "Included",
    no: "Not included",
    plan: "Plan",
  },
  ar: {
    caption: "مقارنة الباقات",
    period: "الدفع",
    monthly: "شهري",
    yearly: "سنوي",
    perMonth: "في الشهر",
    perYear: "في السنة",
    spread: (price) => `${price} في الشهر، تُدفع مرة في السنة`,
    saving: (percent) => `أقل بنسبة ${percent} من الدفع الشهري`,
    choose: "اختيار",
    current: "باقتك الحالية",
    yes: "متوفر",
    no: "غير متوفر",
    plan: "الباقة",
  },
  fr: {
    caption: "Comparer les offres",
    period: "Paiement",
    monthly: "Mensuel",
    yearly: "Annuel",
    perMonth: "par mois",
    perYear: "par an",
    spread: (price) => `${price} par mois, payé une fois par an`,
    saving: (percent) => `${percent} de moins qu’au mois`,
    choose: "Choisir",
    current: "Votre offre",
    yes: "Inclus",
    no: "Non inclus",
    plan: "Offre",
  },
}

type PlanComparisonProps = Omit<
  React.ComponentProps<"div">,
  "children" | "onSelect"
> & {
  plans: readonly HostingPlan[]
  features: readonly PlanFeature[]
  /** ISO 4217: "EGP", "SAR", "USD". */
  currency: string
  onChoose?: (planId: string, period: BillingPeriod) => void
  defaultPeriod?: BillingPeriod
  /** Says "Your plan" instead of a button. */
  currentPlan?: string
  locale?: Locale
  digits?: "latn" | "arab"
  labels?: Partial<PlanComparisonLabels>
}

function PlanComparison({
  plans,
  features,
  currency,
  onChoose,
  defaultPeriod = "yearly",
  currentPlan,
  locale = "en",
  digits = "latn",
  labels,
  className,
  ...props
}: PlanComparisonProps) {
  const words = { ...LABELS[locale], ...labels }
  const id = React.useId()
  const [period, setPeriod] = React.useState<BillingPeriod>(defaultPeriod)
  // On a narrow screen one plan is shown at a time.
  const [shown, setShown] = React.useState(currentPlan ?? plans[0]?.id)

  const tag = `${locale}-u-nu-${digits}`
  const money = (value: number) =>
    new Intl.NumberFormat(tag, {
      style: "currency",
      currency,
      maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
    }).format(value)
  const number = new Intl.NumberFormat(tag)
  const percent = new Intl.NumberFormat(tag, { style: "percent" })

  const groups = [...new Set(features.map((one) => one.group ?? ""))]
  const cell = (planId: string) =>
    cn("ps-5 @3xl:table-cell", planId !== shown && "hidden")

  return (
    <div
      {...props}
      data-slot="plan-comparison"
      className={cn("@container w-full text-sm", className)}
    >
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Choice
          name={`${id}-plan`}
          legend={words.plan}
          value={shown}
          onChange={setShown}
          options={plans.map((plan) => ({ value: plan.id, label: plan.name }))}
          className="@3xl:hidden"
        />
        <Choice
          name={`${id}-period`}
          legend={words.period}
          value={period}
          onChange={(value) => setPeriod(value as BillingPeriod)}
          options={[
            { value: "yearly", label: words.yearly },
            { value: "monthly", label: words.monthly },
          ]}
          className="@3xl:ms-auto"
        />
      </div>

      <table className="w-full table-fixed border-collapse text-start">
        <caption className="sr-only">{words.caption}</caption>
        <thead>
          <tr className="align-top">
            <td className="w-2/5 @3xl:w-1/4" />
            {plans.map((plan) => (
              <th
                key={plan.id}
                scope="col"
                className={cn(cell(plan.id), "pb-5 text-start font-normal")}
              >
                <PlanHead
                  plan={plan}
                  period={period}
                  money={money}
                  percent={percent}
                  words={words}
                  current={plan.id === currentPlan}
                  onChoose={onChoose}
                />
              </th>
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <tbody key={group}>
            {group ? (
              <tr>
                {/* Two columns on a narrow screen, and the rest when it is wide:
                    one heading over all of them would keep the hidden ones open. */}
                <th
                  scope="rowgroup"
                  colSpan={2}
                  className="border-b border-foreground/25 pt-5 pb-2 text-start font-semibold"
                >
                  {group}
                </th>
                {plans.length > 1 ? (
                  <td
                    colSpan={plans.length - 1}
                    className="hidden border-b border-foreground/25 @3xl:table-cell"
                  />
                ) : null}
              </tr>
            ) : null}
            {features
              .filter((feature) => (feature.group ?? "") === group)
              .map((feature) => (
                <tr key={feature.id} className="border-b">
                  <th
                    scope="row"
                    className="py-3 text-start align-top font-normal text-muted-foreground"
                  >
                    {feature.label}
                  </th>
                  {plans.map((plan) => (
                    <td
                      key={plan.id}
                      className={cn(cell(plan.id), "py-3 align-top font-medium")}
                    >
                      <Value
                        value={plan.features[feature.id] ?? false}
                        number={number}
                        words={words}
                      />
                    </td>
                  ))}
                </tr>
              ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}

function PlanHead({
  plan,
  period,
  money,
  percent,
  words,
  current,
  onChoose,
}: {
  plan: HostingPlan
  period: BillingPeriod
  money: (value: number) => string
  percent: Intl.NumberFormat
  words: PlanComparisonLabels
  current: boolean
  onChoose?: (planId: string, period: BillingPeriod) => void
}) {
  const { monthly, yearly } = plan.price
  const saved = monthly > 0 ? 1 - yearly / (monthly * 12) : 0

  return (
    <div className="grid gap-3">
      <div>
        <div className="text-base font-semibold">{plan.name}</div>
        {plan.about ? (
          <div className="text-muted-foreground">{plan.about}</div>
        ) : null}
      </div>
      <div aria-live="polite">
        <div className="flex flex-wrap items-baseline gap-x-1.5">
          <span className="text-2xl font-semibold tabular-nums">
            <bdi>{money(plan.price[period])}</bdi>
          </span>
          <span className="text-muted-foreground">
            {period === "yearly" ? words.perYear : words.perMonth}
          </span>
        </div>
        {/* What is charged is the big number. The rest is worked out from it. */}
        <div className="min-h-10 text-muted-foreground">
          {period === "yearly" ? (
            <>
              <div>{words.spread(money(Math.round((yearly / 12) * 100) / 100))}</div>
              {saved >= 0.01 ? (
                <div className="font-medium text-foreground">
                  {words.saving(percent.format(saved))}
                </div>
              ) : null}
            </>
          ) : null}
        </div>
      </div>
      {current ? (
        <span className="flex h-9 items-center font-medium">{words.current}</span>
      ) : onChoose ? (
        <button
          type="button"
          aria-label={`${words.choose}: ${plan.name}`}
          onClick={() => onChoose(plan.id, period)}
          className={cn(buttonVariants({ variant: "outline" }), "h-9 w-full")}
        >
          {words.choose}
        </button>
      ) : null}
    </div>
  )
}

function Value({
  value,
  number,
  words,
}: {
  value: boolean | string | number
  number: Intl.NumberFormat
  words: PlanComparisonLabels
}) {
  if (typeof value === "number") return <>{number.format(value)}</>
  if (typeof value === "string") return <bdi>{value}</bdi>
  const Icon = value ? CheckIcon : MinusIcon
  return (
    <>
      <Icon
        aria-hidden="true"
        className={cn("size-4.5", value ? "text-primary" : "text-muted-foreground")}
      />
      <span className="sr-only">{value ? words.yes : words.no}</span>
    </>
  )
}

/** Radio buttons that look like a switch: arrow keys work without any code. */
function Choice({
  name,
  legend,
  value,
  onChange,
  options,
  className,
}: {
  name: string
  legend: string
  value: string | undefined
  onChange: (value: string) => void
  options: readonly { value: string; label: string }[]
  className?: string
}) {
  return (
    <fieldset
      className={cn(
        "m-0 inline-flex min-w-0 rounded-lg border border-input p-0.5",
        className
      )}
    >
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => (
        <label
          key={option.value}
          className="relative cursor-pointer rounded-md px-3 py-1.5 font-medium text-muted-foreground has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={option.value === value}
            onChange={() => onChange(option.value)}
            className="sr-only"
          />
          {option.label}
        </label>
      ))}
    </fieldset>
  )
}

export {
  PlanComparison,
  type BillingPeriod,
  type HostingPlan,
  type PlanComparisonLabels,
  type PlanComparisonProps,
  type PlanFeature,
}
