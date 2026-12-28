import { PlanComparison, type HostingPlan, type PlanFeature } from "@/components/ui/plan-comparison"

const features: PlanFeature[] = [
  { id: "disk", label: "Disk", group: "Space" },
  { id: "sites", label: "Sites", group: "Space" },
  { id: "mail", label: "Mailboxes", group: "Space" },
  { id: "backups", label: "Daily backups", group: "Service" },
  { id: "ssh", label: "SSH access", group: "Service" },
  { id: "answer", label: "Answer within", group: "Service" },
]

const plans: HostingPlan[] = [
  {
    id: "small",
    name: "Small",
    about: "One site",
    price: { monthly: 5, yearly: 48 },
    features: { disk: "10 GB", sites: 1, mail: 10, backups: true, ssh: false, answer: "24 h" },
  },
  {
    id: "medium",
    name: "Medium",
    about: "A shop or a few sites",
    price: { monthly: 10, yearly: 96 },
    features: { disk: "40 GB", sites: 5, mail: 50, backups: true, ssh: true, answer: "12 h" },
  },
  {
    id: "large",
    name: "Large",
    about: "An agency",
    price: { monthly: 20, yearly: 192 },
    features: { disk: "120 GB", sites: "No limit", mail: "No limit", backups: true, ssh: true, answer: "2 h" },
  },
]

export default function Demo() {
  return (
    <div className="flex min-h-[640px] w-full items-center justify-center bg-background p-6 text-foreground">
      <div className="w-full max-w-4xl rounded-xl border bg-card p-5">
        <PlanComparison plans={plans} features={features} currency="USD" currentPlan="small" onChoose={() => {}} />
      </div>
    </div>
  )
}
