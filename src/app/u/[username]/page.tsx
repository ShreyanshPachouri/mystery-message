'use client';

import React, { useState } from 'react';
import axios, { AxiosError } from 'axios';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { CardHeader, CardContent, Card } from '@/components/ui/card';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Textarea } from '../../../../components/ui/textarea';
import { toast } from '@/components/ui/use-toast';
import * as z from 'zod';
import { ApiResponse } from '../../../types/ApiResponse';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { messageSchema } from '../../../schemas/messageSchema';
import { useObject } from '@ai-sdk/react';
import {
  suggestMessagesSchema,
  VIBES,
  type Vibe,
} from '../../../schemas/suggestMessagesSchema';

const initialSuggestions = [
  "What's your favorite movie?",
  'Do you have any pets?',
  "What's your dream job?",
];

const GENERIC_SUGGEST_ERROR = 'Something went wrong. Please try again.';

export default function SendMessage() {
  const params = useParams<{ username: string }>();
  const username = params.username;

  const [suggestError, setSuggestError] = useState<string | null>(null);
  const [vibe, setVibe] = useState<Vibe>('friendly');

  const {
    object,
    submit,
    isLoading: isSuggestLoading,
  } = useObject({
    api: '/api/suggest-messages',
    schema: suggestMessagesSchema,
    // Request failed: 429 (body = our plain-text message) or network error
    onError: (err) => {
      console.error('Suggest request failed:', err);
      const msg = err.message?.trim();
      setSuggestError(
        msg && msg.length < 200 && !msg.startsWith('<')
          ? msg
          : GENERIC_SUGGEST_ERROR
      );
    },
    // Stream finished: error here means the final JSON failed the schema
    // (e.g. Gemini timed out mid-stream)
    onFinish: ({ error }) => {
      if (error) {
        console.error('Suggestions failed validation:', error);
        setSuggestError("Couldn't generate suggestions. Please try again.");
      }
    },
  });

  // Partial while streaming: last item may be undefined or half-written
  const suggestions = (object?.suggestions ?? initialSuggestions).filter(
    (s): s is string => typeof s === 'string' && s.trim().length > 0
  );

  const form = useForm<z.infer<typeof messageSchema>>({
    resolver: zodResolver(messageSchema),
  });

  const messageContent = form.watch('content');

  const handleMessageClick = (message: string) => {
    form.setValue('content', message);
  };

  const [isLoading, setIsLoading] = useState(false);

  const onSubmit = async (data: z.infer<typeof messageSchema>) => {
    setIsLoading(true);
    try {
      const response = await axios.post<ApiResponse>('/api/send-message', {
        ...data,
        username,
      });

      toast({
        title: response.data.message,
        variant: 'default',
      });
      form.reset({ ...form.getValues(), content: '' });
    } catch (error) {
      const axiosError = error as AxiosError<ApiResponse>;
      toast({
        title: 'Error',
        description:
          axiosError.response?.data.message ?? 'Failed to sent message',
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const fetchSuggestedMessages = () => {
    setSuggestError(null);
    submit({ username, vibe });
  };

  return (
    <div className="container mx-auto my-8 p-6 bg-white rounded max-w-4xl">
      <h1 className="text-4xl font-bold mb-6 text-center">
        Public Profile Link
      </h1>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <FormField
            control={form.control}
            name="content"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Send Anonymous Message to @{username}</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder="Write your anonymous message here"
                    className="resize-none"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <div className="flex justify-center">
            {isLoading ? (
              <Button disabled>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Please wait
              </Button>
            ) : (
              <Button type="submit" disabled={isLoading || !messageContent}>
                Send It
              </Button>
            )}
          </div>
        </form>
      </Form>

      <div className="space-y-4 my-8">
        <div className="space-y-2">
          <Button
            onClick={fetchSuggestedMessages}
            className="my-4"
            disabled={isSuggestLoading}
          >
            {isSuggestLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Suggesting...
              </>
            ) : (
              'Suggest Messages'
            )}
          </Button>
                  <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {VIBES.map((v) => (
              <Button
                key={v}
                type="button"
                size="sm"
                variant={vibe === v ? 'default' : 'outline'}
                onClick={() => setVibe(v)}
                disabled={isSuggestLoading}
              >
                {v.charAt(0).toUpperCase() + v.slice(1)}
              </Button>
            ))}
          </div>
          <p>Click on any message below to select it.</p>
        </div>
        </div>
        <Card>
          <CardHeader>
            <h3 className="text-xl font-semibold">Messages</h3>
          </CardHeader>
          <CardContent className="flex flex-col space-y-4">
            {suggestError ? (
              <p className="text-red-500">{suggestError}</p>
            ) : (
              suggestions.map((message, index) => (
                <Button
                  key={index}
                  variant="outline"
                  className="mb-2"
                  onClick={() => handleMessageClick(message)}
                >
                  {message}
                </Button>
              ))
            )}
          </CardContent>
        </Card>
      </div>
      <Separator className="my-6" />
      <div className="text-center">
        <div className="mb-4">Get Your Message Board</div>
        <Link href={'/sign-up'}>
          <Button>Create Your Account</Button>
        </Link>
      </div>
    </div>
  );
}
