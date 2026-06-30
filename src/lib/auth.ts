import NextAuth, { type NextAuthOptions } from 'next-auth'
import GoogleProvider from 'next-auth/providers/google'
import { db } from '@/lib/db'

export const authOptions: NextAuthOptions = {
  providers: [
    GoogleProvider({
      clientId: process.env.AUTH_GOOGLE_ID!,
      clientSecret: process.env.AUTH_GOOGLE_SECRET!,
    }),
  ],
  callbacks: {
    async signIn(params) {
      const { profile } = params
      if (!profile?.email) return false
      const existing = await db.user.findUnique({ where: { email: profile.email } })
      if (!existing) {
        await db.user.create({
          data: {
            email: profile.email,
            name: profile.name || profile.email.split('@')[0],
            image: profile.image || undefined,
          },
        })
      } else if (profile.image && existing.image !== profile.image) {
        await db.user.update({
          where: { email: profile.email },
          data: { image: profile.image },
        })
      }
      return true
    },
    async session(params) {
      const { session } = params
      if (session.user?.email) {
        const dbUser = await db.user.findUnique({ where: { email: session.user.email } })
        if (dbUser) {
          session.user.id = dbUser.id
        }
      }
      return session
    },
  },
  pages: {
    signIn: '/',
  },
}

const handler = NextAuth(authOptions)
export { handler as GET, handler as POST }
