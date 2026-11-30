import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { detailMetadata } from "../../../lib/seo";
import WatchClient from "./WatchClient";
import { getVideo, VIDEOS } from "../../../lib/content";
import { gateVideo } from "../../../lib/gate";
import { RETIRED_VIDEOS } from "../../../lib/catalog.generated";
import RetiredRedirect from "./RetiredRedirect";

export function generateStaticParams() {
  // Gồm cả id clip cũ đã thay bằng bản trọn tập, để link cũ / lịch sử xem không bị 404
  return [...VIDEOS.map((v) => ({ id: v.id })), ...Object.keys(RETIRED_VIDEOS).map((id) => ({ id }))];
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const to = RETIRED_VIDEOS[id];
  if (to) return { robots: { index: false, follow: true }, alternates: { canonical: `/watch/${to}` } };
  const video = getVideo(id);
  if (!video) return {};
  return detailMetadata({
    path: `/watch/${id}`,
    titles: video.titles,
    level: video.level,
    description: `Video tiếng Nhật ${video.level} có phụ đề furigana bấm từng từ, chép chính tả và shadowing.`,
    image: `https://i.ytimg.com/vi/${video.youtubeId}/hqdefault.jpg`,
  });
}

export default async function WatchPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (RETIRED_VIDEOS[id]) return <RetiredRedirect from={id} to={RETIRED_VIDEOS[id]} />;
  const video = getVideo(id);
  if (!video) notFound();
  // Video VIP: trang tĩnh chỉ mang 2 câu đầu, phần còn lại tải qua /api/content khi có VIP
  return <WatchClient videoId={id} youtubeId={video.youtubeId} video={gateVideo(video)} />;
}
