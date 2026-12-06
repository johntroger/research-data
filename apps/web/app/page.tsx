import { DiscoveryWorkspace } from "./discovery-workspace";

export const dynamic = "force-dynamic";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
  return <DiscoveryWorkspace rawParams={await searchParams} defaultView="papers" basePath="/" />;
}
