import { createFileRoute } from "@tanstack/react-router";
import { AdminBusiness } from "@/components/admin/AdminBusiness";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({
    meta: [
      { title: "Overview — InterviewCopilot admin" },
      { name: "description", content: "Protected overview business administration for InterviewCopilot." },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: () => <AdminBusiness page="overview" />,
});
