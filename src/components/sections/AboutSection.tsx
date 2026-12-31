'use client';

import ScrollReveal from '@/components/ScrollReveal';
import SectionHeading from '@/components/SectionHeading';
import { useQiitaStats } from '@/hooks/useQiitaStats';

export default function AboutSection() {
  const qiitaStats = useQiitaStats();

  return (
    <SectionHeading
      title="About"
      subtitle="AWS Engineer &amp; Tech Writer"
      id="about"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
        {/* Profile Image / Avatar */}
        <ScrollReveal direction="left">
          <div className="relative flex justify-center">
            <div className="relative">
              <div className="w-64 h-64 md:w-72 md:h-72 rounded-2xl overflow-hidden neon-border">
                <div className="w-full h-full bg-gradient-to-br from-accent-cyan/20 to-accent-purple/20 flex items-center justify-center">
                  <img
                    src="/images/mascot/mascot-books.webp"
                    loading="lazy"
                    alt="miruky"
                    className="w-full h-full object-contain p-5"
                  />
                </div>
              </div>
              {/* Decorative elements */}
              <div className="absolute -top-4 -right-4 w-8 h-8 bg-accent-cyan/20 rounded-lg rotate-12 animate-float" />
              <div className="absolute -bottom-3 -left-3 w-6 h-6 bg-accent-purple/20 rounded-full animate-float" style={{ animationDelay: '1s' }} />
            </div>
          </div>
        </ScrollReveal>

        {/* Description */}
        <ScrollReveal direction="right" delay={0.2}>
          <div className="space-y-6">
            <div className="space-y-4">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                普段はAWSを使用したクラウドインフラの設計・構築〜運用・保守の業務を行っています。
                また、QiitaにてAWS・AIを中心とした技術記事を投稿しています。
              </p>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                文系（歴史学科）出身で、ITは独学で始めました。
                AWS認定は2026年1月に12冠を達成し、今は<span className="text-cyan-700 dark:text-accent-cyan font-semibold">14資格</span>を持っています。
                応用情報、ネットワークスペシャリスト、LPIC-3なども取得しました。
              </p>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Qiitaでは<span className="text-cyan-700 dark:text-accent-cyan font-semibold">{qiitaStats.articleCount}本</span>の技術記事を公開し、
                最高<span className="text-cyan-700 dark:text-accent-cyan font-semibold">{qiitaStats.maxLikes}いいね</span>を獲得。
                2026年は約311万回読まれ、月間Contributor賞を4か月連続で受賞しました。
                Zennの無料の本9冊と、dev.toの英語記事37本も公開しています。
              </p>
            </div>

            {/* Quick Info */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: '所在地', value: 'Japan' },
                { label: '業務', value: 'Cloud Infra' },
                { label: '主要技術', value: 'AWS / Python' },
                { label: '趣味', value: '技術記事執筆' },
              ].map((info) => (
                <div
                  key={info.label}
                  className="glass-card p-3 text-center hover-card"
                >
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-1">
                    {info.label}
                  </div>
                  <div className="text-sm font-semibold dark:text-white text-slate-900">
                    {info.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </ScrollReveal>
      </div>
    </SectionHeading>
  );
}
