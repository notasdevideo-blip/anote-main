'use client'

import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { useSession, signIn } from 'next-auth/react'
import { Video, MessageSquare, Share2, BookOpen } from 'lucide-react'
import { useAppStore } from '@/store/useAppStore'
import { ThemeToggle } from '@/components/ThemeToggle'
import { LanguageSwitcher } from '@/components/LanguageSwitcher'
import { useT } from '@/i18n'

const stagger = {
  hidden: { opacity: 0, y: 20 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: i * 0.08, duration: 0.4, ease: 'easeOut' as const },
  }),
}

export function LandingPage() {
  const { data: session } = useSession()
  const { setUserId, setUser, setShowOnboarding } = useAppStore()
  const { t } = useT()

  const features = [
    { icon: Video, title: t('landing.feature1Title'), desc: t('landing.feature1Desc') },
    { icon: MessageSquare, title: t('landing.feature2Title'), desc: t('landing.feature2Desc') },
    { icon: Share2, title: t('landing.feature3Title'), desc: t('landing.feature3Desc') },
    { icon: BookOpen, title: t('landing.feature4Title'), desc: t('landing.feature4Desc') },
  ]

  useEffect(() => {
    if (session?.user?.id && session.user.email) {
      localStorage.setItem('annotube_user_id', session.user.id)
      setUserId(session.user.id)
      setUser({
        id: session.user.id,
        email: session.user.email,
        name: session.user.name || session.user.email.split('@')[0],
        bio: '',
        avatar: session.user.image || '',
        createdAt: '',
        updatedAt: '',
        _count: { videos: 0, annotations: 0 },
      })
      if (!localStorage.getItem('annotube_onboarded')) {
        setShowOnboarding(true)
      }
    }
  }, [session, setUserId, setUser, setShowOnboarding])

  return (
    <div className="h-screen bg-gradient-to-br from-slate-50 via-white to-violet-50/30 dark:from-slate-950 dark:via-slate-950 dark:to-violet-950/10 overflow-hidden relative flex flex-col">
      {/* Background image */}
      <div className="absolute inset-0 z-0">
        <motion.img
          src="/landing-bg.jpg"
          alt=""
          className="w-full h-full object-cover opacity-[0.07] dark:opacity-[0.04]"
          animate={{
            scale: [1, 1.08, 1.03, 1.1, 1],
            x: [0, 12, -6, 8, 0],
            y: [0, -10, 6, -12, 0],
            rotate: [0, 0.4, -0.3, 0.5, 0],
          }}
          transition={{
            duration: 35,
            repeat: Infinity,
            ease: 'easeInOut',
            times: [0, 0.25, 0.5, 0.75, 1],
          }}
        />
        <motion.div
          className="absolute inset-0 bg-gradient-to-tr from-violet-600/5 via-transparent to-amber-500/5 dark:from-violet-600/10 dark:to-amber-500/10"
          animate={{ opacity: [0.3, 0.7, 0.2, 0.6, 0.3] }}
          transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut', times: [0, 0.25, 0.5, 0.75, 1] }}
        />
      </div>
      {/* Top bar */}
      <div className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2 relative left-[755px] top-[87px]">
          <img src="/logo-OMNI.png" alt="OMNI" className="h-[32%] w-[29%] max-w-[4%] scale-[4] origin-left dark:invert relative left-[-176px] top-[26px]" />
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <LanguageSwitcher />
        </div>
      </div>

      {/* Hero */}
      <div className="relative z-10 flex-1 flex flex-col justify-center px-6">
        <div className="absolute top-1/4 left-1/4 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-violet-500/5 dark:bg-violet-500/10 blur-3xl pointer-events-none" />
        <div className="absolute bottom-1/4 right-1/4 translate-x-1/2 translate-y-1/2 w-[500px] h-[500px] rounded-full bg-purple-500/5 dark:bg-purple-500/10 blur-3xl pointer-events-none" />

        <div className="max-w-4xl mx-auto text-center relative left-[19px] top-[129px]">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground mb-3 leading-[1.1]">
              {t('landing.title1')}
              <br />
              <span className="bg-gradient-to-r from-violet-600 to-purple-600 bg-clip-text text-transparent">
              </span>
            </h1>
            <p className="text-sm sm:text-base text-muted-foreground max-w-xl mx-auto mb-6 leading-relaxed">
              {t('landing.subtitle')}
            </p>
          </motion.div>

          {/* Google Sign-In */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2, duration: 0.5 }}
          >
            <button
              onClick={() => signIn('google', { callbackUrl: '/' })}
              className="inline-flex items-center gap-3 h-12 px-6 rounded-xl border border-border bg-white dark:bg-slate-900 hover:bg-muted/50 font-medium text-sm transition-all shadow-sm hover:shadow-md"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
              </svg>
              {t('landing.signIn')}
            </button>
          </motion.div>
        </div>
      </div>

      {/* Features */}
      <div className="relative z-10 max-w-5xl mx-auto px-6 pb-4">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              custom={i}
              initial="hidden"
              animate="show"
              variants={stagger}
              className="group p-3 rounded-xl border border-violet-100 dark:border-violet-800/20 bg-white/60 dark:bg-slate-950/40 backdrop-blur-sm hover:border-violet-200 dark:hover:border-violet-700/30 hover:shadow-lg hover:shadow-violet-500/5 transition-all"
            >
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-violet-500/10 to-purple-500/10 dark:from-violet-500/20 dark:to-purple-500/20 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
                <f.icon className="w-4 h-4 text-violet-600 dark:text-violet-400" />
              </div>
              <h3 className="text-xs font-semibold text-foreground mb-0.5">{f.title}</h3>
              <p className="text-[11px] text-muted-foreground leading-snug">{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>

      {/* Footer */}
      <div className="relative z-10 border-t border-border/40 bg-white/60 dark:bg-slate-950/60 backdrop-blur-sm py-2 px-6">
        <div className="max-w-5xl mx-auto flex items-center justify-between text-xs text-muted-foreground">
          <span>OMNI-NOTE</span>
          <span>{new Date().getFullYear()}</span>
        </div>
      </div>
    </div>
  )
}
