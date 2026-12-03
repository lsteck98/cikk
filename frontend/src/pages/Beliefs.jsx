
import { useParams } from "react-router-dom";

const beliefsContent = {
  en: {
    title: "Beliefs",
    introduction:
      "We hold the faith which is common to all the believers (Titus 1:4, Jude 3):",
    beliefs: [
      "The Bible is the complete divine revelation inspired word by word by God through the Holy Spirit (2 Pet. 1:21, 2 Tim. 3:16)",
      "God is uniquely one, yet triune — the Father, the Son, and the Spirit (1 Tim. 2:5a, Matt. 28:19)",
      "The Son of God, even God Himself, was incarnated to be a man by the name of Jesus Christ (John 1:1, John 1:14)",
      "Christ died on the cross for our sins, shedding His blood for our redemption (1 Pet. 2:24, Eph. 1:7a)",
      "Christ resurrected from among the dead on the third day (1 Cor. 15:4)",
      "Christ ascended to the right hand of God to be Lord of all (Acts 1:9, Acts 2:33, Acts 2:36)",
      "Whenever any person repents to God and believes in the Lord Jesus Christ, he is regenerated (born again) and becomes a living member of the one Body of Christ (Acts 20:21, John 3:3, Eph. 1:22-23, Rom. 12:5)",
      "Christ is coming again to receive His believers to Himself (1 Thes. 2:19)",
    ],
  },
  zh: {
    title: "我們的信仰",
    introduction: "我們持守所有信徒所共有的信仰 (多一4，猶3):",
    beliefs: [
      "聖經是神完整神聖啟示,字字都是神藉聖靈所默示的 (彼後一21，提後三16)",
      "神是獨一三一神 —— 父、子、靈 (提後二5上，太二八19)",
      "神的兒子，就是神自己，道成肉身成為人，名叫耶穌基督 (約一1，約一14)",
      "基督為我們的罪死在十字架上，流出祂的血來救贖我們 (彼前二24，弗一7上)",
      "第三天基督從死人中復活 (林前十五4)",
      "基督升到神的右邊，被立為萬有的主 (徒一9，徒二33，徒二36)",
      "人一旦向神悔改並相信主耶穌基督，他就得著重生 (再生一次)，他就成為基督身體上活肢體 (徒二十21，約三3，弗一22～23，羅十二5)",
      "基督要再來接祂的信徒歸祂自己 (帖前二19)",
    ],
  },
  bm: {
    title: "Kepercayaan Kami",
    introduction: "Kami berpegang pada kepercayaan sepunya bagi semua percayawan (Tit. 1:4; Yud. 3):",
    beliefs: [
      "Bible ialah wahi divin yang lengkap, dan diilhamkan Tuhan kata demi kata menerusi Roh Kudus (2 Ptr. 1:21, 2 Tim. 3:16)",
      "Tuhan adalah satu secara unik, namun juga tritunggal - Bapa, Anak, dan Roh (1 Tim. 2:5a, Mat 28:19)",
      "Anak Tuhan, bahkan Tuhan sendiri, telah berinkarnasi untuk menjadi seorang manusia bernama Yesus Kristus (Yoh. 1:1, Yoh. 1:14)",
      "Kristus mati di atas salib untuk dosa-dosa kami, dan menumpahkan darah-Nya demi menyempurnakan penebusan untuk kita (1 Ptr. 2:24, Ef. 1:7a)",
      "Kristus bangkit daripada yang mati pada hari ketiga (1 Kor. 15:4)",
      "Kristus naik ke syurga ke sebelah kanan Tuhan untuk menjadi Tuan segala (Kis. 1:9, Kis. 2:33, Kis. 2:36)",
      "Bila-bila seseorang bertaubat kepada Tuhan dan percaya kepada Tuan Yesus Kristus, dia dilahirukan (dilahirkan semula) dan menjadi anggota hidup kepada Tubuh Kristus yang satu itu (Kis. 20:21, Yoh. 3:3, Ef. 1:22-23, Roma 12:5)",
      "Kristus akan datang lagi untuk menerima percayawan-Nya kepada diri-Nya (1 Tes. 2:19)",
    ],
  },
};

export default function Beliefs() {
  const { lang = "en" } = useParams();
  const content = beliefsContent[lang] || beliefsContent.en;

  return (
    <section aria-labelledby="beliefs-title" className="bg-[#f7f8fc] text-slate-700">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <header className="mb-8 border-b border-slate-200 pb-8 text-center sm:mb-10 sm:pb-10">
          <h1 id="beliefs-title" className="page-title">
            {content.title}
          </h1>
          <p className="page-description">
            {content.introduction}
          </p>
        </header>

        <ol className="grid gap-4 md:grid-cols-2 lg:gap-6">
          {content.beliefs.map((belief, index) => {
            const referenceStart = belief.lastIndexOf("(");
            const statement = referenceStart >= 0 ? belief.slice(0, referenceStart).trim() : belief;
            const reference = referenceStart >= 0 ? belief.slice(referenceStart + 1, -1) : "";

            return (
              <li key={index} className="flex gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:gap-5 sm:p-7">
                <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#eeebfa] text-sm font-semibold tabular-nums tracking-wider text-[#74679b]">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="flex min-w-0 flex-1 flex-col pt-1">
                  <p className="text-base leading-7 text-[#1e2b50]">{statement}</p>
                  {reference && (
                    <p className="mt-5 border-t border-slate-100 pt-4 text-base leading-7">{reference}</p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
