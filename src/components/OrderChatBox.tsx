import { ImagePlus, Loader2, Send } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BUCKET_ORDER_FILES, supabase } from '../lib/supabase';
import type { MessageRow } from '../types/db';

export interface OrderChatBoxProps {
  orderId: string;
  userId: string;
}

export const OrderChatBox: React.FC<OrderChatBoxProps> = ({
  orderId,
  userId,
}) => {
  const [messages, setMessages] = useState<MessageRow[]>([]);
  const [fotoUrls, setFotoUrls] = useState<Record<string, string>>({});
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [errMsg, setErrMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const signMissingPhotos = useCallback(async (rows: MessageRow[]) => {
    const withPhoto = rows.filter((m) => Boolean(m.foto_path));
    if (withPhoto.length === 0) return;

    const entries = await Promise.all(
      withPhoto.map(async (m) => {
        const { data } = await supabase.storage
          .from(BUCKET_ORDER_FILES)
          .createSignedUrl(m.foto_path as string, 3600);
        return [m.id, data?.signedUrl ?? ''] as const;
      })
    );
    const valid = entries.filter(([, url]) => Boolean(url));
    if (valid.length > 0) {
      setFotoUrls((prev) => ({ ...prev, ...Object.fromEntries(valid) }));
    }
  }, []);

  const fetchMessages = useCallback(async () => {
    const { data, error } = await supabase
      .from('messages')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true });

    if (error) {
      setErrMsg(error.message);
      return;
    }
    const rows = (data ?? []) as MessageRow[];
    setMessages(rows);
    void signMissingPhotos(rows);
  }, [orderId, signMissingPhotos]);

  useEffect(() => {
    void fetchMessages();
    const channel = supabase
      .channel(`chat-order-${orderId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `order_id=eq.${orderId}`,
        },
        (payload) => {
          const msg = payload.new as MessageRow;
          setMessages((prev) =>
            prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]
          );
          if (msg.foto_path) void signMissingPhotos([msg]);
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [orderId, fetchMessages, signMissingPhotos]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    const isi = text.trim();
    if (!isi || sending) return;

    setSending(true);
    setErrMsg(null);
    const { error } = await supabase.from('messages').insert({
      order_id: orderId,
      sender_id: userId,
      isi,
      foto_path: null,
    });

    if (error) setErrMsg(error.message);
    else setText('');
    setSending(false);
  };

  const handleSendPhoto = async (file: File) => {
    if (sending) return;
    setSending(true);
    setErrMsg(null);

    const ext = file.name.split('.').pop() || 'jpg';
    const path = `${orderId}/chat_${Date.now()}.${ext}`;
    const { error: upErr } = await supabase.storage
      .from(BUCKET_ORDER_FILES)
      .upload(path, file);

    if (upErr) {
      setErrMsg(upErr.message);
      setSending(false);
      return;
    }

    const { error: insErr } = await supabase.from('messages').insert({
      order_id: orderId,
      sender_id: userId,
      isi: '',
      foto_path: path,
    });

    if (insErr) setErrMsg(insErr.message);
    setSending(false);
  };

  return (
    <section className="card space-y-2.5 p-3.5">
      <div className="flex items-center justify-between border-b border-line pb-2">
        <h3 className="text-xs font-extrabold text-ink">Obrolan Pesanan</h3>
        <span className="text-[11px] text-muted">Foto & pesan privat</span>
      </div>

      <div className="max-h-56 space-y-2 overflow-y-auto rounded-xl bg-page p-2.5">
        {messages.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted">
            Belum ada pesan. Koordinasikan titik lokasi atau detail kerusakan di
            sini.
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.sender_id === userId;
            return (
              <div
                key={m.id}
                className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs ${
                    mine
                      ? 'bg-brand text-white'
                      : 'border border-line bg-white text-ink'
                  }`}
                >
                  {m.foto_path &&
                    (fotoUrls[m.id] ? (
                      <img
                        src={fotoUrls[m.id]}
                        alt="Lampiran obrolan"
                        className="mb-1 max-h-40 rounded-lg object-contain"
                      />
                    ) : (
                      <span className="italic opacity-75">Memuat foto...</span>
                    ))}
                  {m.isi && <p className="whitespace-pre-wrap">{m.isi}</p>}
                  <span
                    className={`mt-1 block text-[10px] ${
                      mine ? 'text-blue-100' : 'text-muted'
                    }`}
                  >
                    {new Date(m.created_at).toLocaleTimeString('id-ID', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {errMsg && (
        <p className="rounded-lg bg-red-50 px-2.5 py-1.5 text-[11px] font-semibold text-danger">
          {errMsg}
        </p>
      )}

      <form onSubmit={handleSendText} className="flex items-center gap-1.5">
        <label
          aria-label="Kirim foto"
          className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-line bg-white text-brand hover:bg-brand-soft"
        >
          <ImagePlus className="h-4 w-4" />
          <input
            type="file"
            accept="image/*"
            disabled={sending}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleSendPhoto(f);
              e.target.value = '';
            }}
          />
        </label>

        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Tulis pesan..."
          className="input min-h-11 py-2 text-xs"
        />

        <button
          type="submit"
          disabled={sending || !text.trim()}
          aria-label="Kirim pesan"
          className="btn-primary h-11 w-11 shrink-0 px-0"
        >
          {sending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </button>
      </form>
    </section>
  );
};
