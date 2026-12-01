import { createFileRoute } from "@tanstack/react-router";
import { AdminBusiness } from "@/components/admin/AdminBusiness";

export const Route = createFileRoute("/_authenticated/admin/ads")({
  head: () => ({
    meta: [
      { title: "Ads — InterviewCopilot admin" },
      { name: "description", content: "Protected ads business administration for InterviewCopilot." },
      { property: "og:title", content: "Ads — InterviewCopilot admin" },
      { property: "og:description", content: "Protected ads business administration for InterviewCopilot." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => <AdminBusiness page="ads" />,
});
