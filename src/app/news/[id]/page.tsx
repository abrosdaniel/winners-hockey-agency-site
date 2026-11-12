import type { Metadata } from "next";
import directus from "@services/directus";
import { readItem } from "@directus/sdk";
import "./new.css";
import { Wrapper } from "@/components/Wrapper";
import { MenuShape } from "@/components/MenuShape";
import { Photo } from "@/components/Photo";
import RecomendateArticle from "@/shared/RecomendateArticle";
import { sanitizeArticleHtml } from "@/lib/sanitize-html";

interface Props {
  params: Promise<{
    id: string;
  }>;
}

export const revalidate = 0;

export const generateMetadata = async ({
  params,
}: Props): Promise<Metadata> => {
  const { id } = await params;
  const news = await directus.request(
    readItem("news", id!, {
      filter: { status: { _eq: "published" } },
      fields: ["*"],
    })
  );

  if (!news) {
    return {
      title: "Новость не найдена",
      description: "Кажется, такой новости не существует. Попробуйте еще раз.",
      openGraph: {
        title: "Новость не найдена",
        description:
          "Кажется, такой новости не существует. Попробуйте еще раз.",
        url: "https://wnrs.ru",
        siteName: "WINNERS Hockey Agency",
        images: [
          {
            url: "https://wnrs.ru/assets/img/og.png",
            width: 1200,
            height: 630,
            alt: "Хоккейное агентство WINNERS",
          },
        ],
        locale: "ru_RU",
        type: "website",
      },
      twitter: {
        card: "summary_large_image",
        title: "Новость не найдена",
        description:
          "Кажется, такой новости не существует. Попробуйте еще раз.",
        images: ["https://wnrs.ru/assets/img/og.png"],
      },
    };
  }

  return {
    title: news.title,
    description: news.description,
    openGraph: {
      title: news.title,
      description: news.description,
      url: `https://wnrs.ru/news/${news.id}`,
      siteName: "WINNERS Hockey Agency",
      images: [
        {
          url: `https://wnrs.ru/api/img/${news.image}`,
          width: 1200,
          height: 630,
          alt: news.title,
        },
      ],
      locale: "ru_RU",
      type: "article",
      publishedTime: news.date_created,
      modifiedTime: news.date_updated,
    },
    twitter: {
      card: "summary_large_image",
      title: news.title,
      description: news.description,
      images: [`https://wnrs.ru/api/img/${news.image}`],
    },
  };
};

export default async function NewsArticlePage({ params }: Props) {
  const { id } = await params;
  const news = await directus.request(
    readItem("news", id!, {
      filter: { status: { _eq: "published" } },
      fields: ["*"],
    })
  );

  if (!news) {
    return <div>Статья не найдена</div>;
  }

  return (
    <>
      <MenuShape className="bg-[#171D3D]" />
      <Wrapper size="none">
        <Photo
          className="w-full aspect-video h-48 lg:h-[450px]"
          src={`/api/img/${news.image}`}
          alt={news.title}
          position="top"
        />
        <div className="flex flex-col lg:flex-row lg:gap-4">
          <div className="px-2 lg:px-0 lg:w-4/6 min-w-0">
            {news.type === "exclusive" && (
              <div className="flex flex-wrap gap-4 relative mt-4 lg:mt-6">
                <h2 className="font-inter font-bold bg-[#FF730A] text-white flex justify-center items-center rounded-full h-fit uppercase px-2 py-1 text-xs lg:text-base">
                  Эксклюзив
                </h2>
              </div>
            )}
            <h1 className="font-inter font-bold text-2xl leading-7 text-[#171D3D] mt-4 lg:text-4xl mb-6">
              {news.title}
            </h1>
            <div
              className="article article--full font-inter font-normal text-base leading-5 text-black lg:text-lg mb-16"
              dangerouslySetInnerHTML={{ __html: sanitizeArticleHtml(news.article) }}
            />
          </div>
          <div className="bg-[#F5F5F5] px-2 py-5 lg:w-2/6 lg:px-7 lg:py-7 flex flex-col gap-5 lg:gap-0 relative">
            <h2 className="font-bold text-4xl text-[#171D3D] lg:text-4xl lg:mb-4">
              Другие новости
            </h2>
            <RecomendateArticle currentArticleId={news.id} />
            <div className="absolute bg-[#F5F5F5] h-16 w-full -bottom-16 left-0"></div>
          </div>
        </div>
      </Wrapper>
    </>
  );
}
