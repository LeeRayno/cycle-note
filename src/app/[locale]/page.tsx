import Home from "@/components/Home";

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  return <Home locale={(await params).locale} />;
}
