import Link from 'next/link';
import { Mail, Sparkles, ShieldCheck, ToggleRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '@/components/ui/carousel';

// Demo content for the carousel (not real user data)
const sampleMessages = [
  {
    title: 'Message from a mystery guest',
    content: 'Your talk at the meetup was the best one of the day.',
    received: '10 minutes ago',
  },
  {
    title: 'Message from a secret admirer',
    content: 'What song do you have on repeat right now?',
    received: '2 hours ago',
  },
  {
    title: 'Message from an old classmate',
    content: 'You always made group projects less painful. Thank you!',
    received: '1 day ago',
  },
];

const features = [
  {
    icon: Sparkles,
    title: 'Stuck on what to say?',
    description:
      'Pick a vibe (friendly, funny, deep or curious) and get AI-suggested questions in seconds.',
  },
  {
    icon: ShieldCheck,
    title: 'Kept respectful',
    description:
      'Every message is checked before it is delivered, so harassment and threats never reach you.',
  },
  {
    icon: ToggleRight,
    title: "You're in control",
    description:
      'Pause incoming messages anytime and delete anything you do not want to keep.',
  },
];

export default function Home() {
  return (
    <>
      <main className="flex-grow">
        {/* Hero */}
        <section className="bg-gray-800 text-white px-4 md:px-24 py-16 md:py-24 text-center">
          <h1 className="text-3xl md:text-5xl font-bold">
            Get honest messages, anonymously.
          </h1>
          <p className="mt-4 md:mt-6 text-base md:text-lg text-gray-300 max-w-2xl mx-auto">
            Share your link. Anyone can send you a message without signing up,
            and only you get to read them.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <Link href="/sign-up">
              <Button size="lg" className="w-full sm:w-auto bg-white text-black hover:bg-gray-200">
                Create your link
              </Button>
            </Link>
            <Link href="/sign-in">
              <Button
                size="lg"
                variant="outline"
                className="w-full sm:w-auto bg-transparent text-white border-white hover:bg-white/10 hover:text-white"
              >
                Sign in
              </Button>
            </Link>
          </div>
        </section>

        {/* Sample messages */}
        <section className="px-4 md:px-24 py-12 md:py-16 bg-gray-50">
          <h2 className="text-2xl md:text-3xl font-semibold text-center">
            What your inbox could look like
          </h2>
          <div className="mt-8 flex justify-center">
            <Carousel className="w-full max-w-lg md:max-w-xl">
              <CarouselContent>
                {sampleMessages.map((message, index) => (
                  <CarouselItem key={index} className="p-4">
                    <Card>
                      <CardHeader>
                        <CardTitle>{message.title}</CardTitle>
                      </CardHeader>
                      <CardContent className="flex flex-col md:flex-row items-start gap-3">
                        <Mail className="h-5 w-5 flex-shrink-0 mt-1" />
                        <div>
                          <p>{message.content}</p>
                          <p className="mt-2 text-xs text-muted-foreground">
                            {message.received}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="hidden sm:flex" />
              <CarouselNext className="hidden sm:flex" />
            </Carousel>
          </div>
        </section>

        {/* Features */}
        <section className="px-4 md:px-24 py-12 md:py-16">
          <div className="grid gap-6 md:grid-cols-3 max-w-5xl mx-auto">
            {features.map(({ icon: Icon, title, description }) => (
              <Card key={title}>
                <CardHeader>
                  <Icon className="h-6 w-6" />
                  <CardTitle className="mt-2">{title}</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">{description}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      </main>

      <footer className="text-center p-4 md:p-6 bg-gray-900 text-gray-300 text-sm">
        © {new Date().getFullYear()} Mystery Message. All rights reserved.
      </footer>
    </>
  );
}