import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import ErrorState from '../components/common/ErrorState';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import { useAuth } from '../context/AuthContext';
import { getStates, getTrips, sendAssistantMessage } from '../services/api';

const suggestions = [
  'Suggest historical places in Maharashtra',
  'I have ₹3,000 remaining. What can I do?',
  'Make my trip cheaper',
  'Replace tomorrow\'s afternoon activity',
];

export default function Assistant() {
  const { user } = useAuth();
  const location = useLocation();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [states, setStates] = useState([]);
  const [trips, setTrips] = useState([]);
  const [selectedState, setSelectedState] = useState('');
  const [budgetContext, setBudgetContext] = useState('');
  const [selectedTripId, setSelectedTripId] = useState('');
  const endOfMessagesRef = useRef(null);

  useEffect(() => {
    let active = true;
    getStates()
      .then((data) => {
        if (active) setStates(data.states || []);
      })
      .catch(() => {});

    if (user) {
      getTrips()
        .then((data) => {
          if (active) setTrips(data.trips || []);
        })
        .catch(() => {});
    } else {
      setTrips([]);
    }
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    endOfMessagesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading, error]);

  async function requestAssistantReply(conversation) {
    setLoading(true);
    setError('');
    try {
      const apiMessages = conversation.slice(-20).map(({ role, content }) => ({ role, content }));
      const context = {
        ...(selectedState && { state: selectedState, destination: selectedState }),
        ...(budgetContext && { budget: budgetContext }),
        ...(selectedTripId && { itineraryId: selectedTripId }),
        ...(user?.preferences?.length && { preferences: user.preferences }),
      };

      const response = await sendAssistantMessage(apiMessages, context);
      if (typeof response.reply !== 'string' || !response.reply.trim()) {
        throw new Error('The assistant returned an empty reply. Please try again.');
      }
      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: response.reply,
          groundedReferences: response.groundedReferences,
          isFallback: response.isFallback,
        },
      ]);
    } catch (requestError) {
      setError(requestError?.message || "We couldn't get a reply. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function sendMessage(content = input) {
    const text = content.trim();
    if (!text || loading || !user) return;

    const conversation = [...messages, { role: 'user', content: text }];
    setMessages(conversation);
    setInput('');
    requestAssistantReply(conversation);
  }

  function handleSubmit(event) {
    event.preventDefault();
    sendMessage();
  }

  function handleKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  }

  function retryLastMessage() {
    if (messages.at(-1)?.role === 'user') requestAssistantReply(messages);
  }

  function clearConversation() {
    setMessages([]);
    setInput('');
    setError('');
  }

  return (
    <div className="assistant-page">
      <section className="assistant-layout" aria-labelledby="assistant-title">
        <header className="assistant-heading">
          <div>
            <p className="assistant-heading__eyebrow">Context-Aware Travel Intelligence</p>
            <h1 id="assistant-title">Travel assistant</h1>
            <p>Grounded in our India catalog, your saved trips, budget, and travel preferences.</p>
          </div>
          <Button
            className="assistant-clear"
            variant="secondary"
            type="button"
            disabled={!messages.length || loading}
            onClick={clearConversation}
          >
            Clear conversation
          </Button>
        </header>

        {!user ? (
          <div className="assistant-auth-card" role="status">
            <h2>Sign in to use the AI Travel Assistant</h2>
            <p>Your assistant connects to your saved trips, preferences, and verified destination catalog.</p>
            <Link className="bv-button bv-button--primary" to="/login" state={{ from: location }}>
              Sign in to continue
            </Link>
          </div>
        ) : (
          <>
            <div className="assistant-context-bar" aria-label="Conversation context">
              <label>
                <span>Destination</span>
                <select value={selectedState} onChange={(event) => setSelectedState(event.target.value)}>
                  <option value="">Any in India</option>
                  {states.map((s) => <option key={s.slug} value={s.name}>{s.name}</option>)}
                </select>
              </label>
              <label>
                <span>Budget (INR)</span>
                <input
                  type="number"
                  min="0"
                  placeholder="e.g. 15000"
                  value={budgetContext}
                  onChange={(event) => setBudgetContext(event.target.value)}
                />
              </label>
              <label>
                <span>Active trip</span>
                <select value={selectedTripId} onChange={(event) => setSelectedTripId(event.target.value)}>
                  <option value="">No trip selected</option>
                  {trips.map((trip) => (
                    <option key={trip._id} value={trip._id}>
                      {trip.title || trip.states?.join(', ') || 'Saved itinerary'}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <section className="assistant-chat" aria-label="Travel assistant conversation">
              <div className="assistant-messages" role="log" aria-label="Conversation history" aria-live="polite" aria-relevant="additions">
                {messages.length === 0 ? (
                  <div className="assistant-welcome">
                    <div className="assistant-message assistant-message--assistant">
                      <span className="assistant-message__speaker">RoveIndia</span>
                      <p>Namaste{user?.name ? `, ${user.name}` : ''}. Pick a destination or saved trip above, or ask any India travel question.</p>
                    </div>
                    <div className="assistant-suggestions" aria-label="Suggested questions">
                      <p>Try asking</p>
                      <div>
                        {suggestions.map((suggestion) => (
                          <button
                            className="assistant-suggestion"
                            key={suggestion}
                            type="button"
                            onClick={() => sendMessage(suggestion)}
                          >
                            {suggestion}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  messages.map((message, index) => (
                    <article
                      className={`assistant-message assistant-message--${message.role}`}
                      key={`${message.role}-${index}`}
                      aria-label={message.role === 'user' ? 'Your message' : 'Assistant message'}
                    >
                      <span className="assistant-message__speaker">
                        {message.role === 'user' ? 'You' : 'RoveIndia'}
                        {message.isFallback && <Badge variant="accent">Catalog Fallback</Badge>}
                      </span>
                      <p>{message.content}</p>
                      {(message.groundedReferences?.places?.length > 0 || message.groundedReferences?.hotels?.length > 0) && (
                        <div className="assistant-grounded-links">
                          {message.groundedReferences.places?.slice(0, 3).map((p) => (
                            <Link key={p.id} to={`/places/${p.id}`} className="assistant-ref-chip">
                              {p.name} ↗
                            </Link>
                          ))}
                          {message.groundedReferences.hotels?.slice(0, 2).map((h) => (
                            <Link key={h.id} to={`/hotels/${h.id}`} className="assistant-ref-chip">
                              {h.name} ↗
                            </Link>
                          ))}
                        </div>
                      )}
                    </article>
                  ))
                )}
                {loading && (
                  <div className="assistant-message assistant-message--assistant assistant-message--loading" role="status">
                    <span className="assistant-message__speaker">RoveIndia</span>
                    <span className="assistant-typing"><i /><i /><i /></span>
                    <span className="assistant-loading-label">Checking destinations &amp; building answer…</span>
                  </div>
                )}
                {error && (
                  <ErrorState className="assistant-error" message={error} onRetry={retryLastMessage} />
                )}
                <div ref={endOfMessagesRef} />
              </div>

              <form className="assistant-composer" onSubmit={handleSubmit}>
                <label className="assistant-composer__label" htmlFor="assistant-input">Your message</label>
                <textarea
                  id="assistant-input"
                  name="message"
                  rows="2"
                  maxLength="2000"
                  placeholder="Ask about a place, route, remaining budget, or saved trip…"
                  value={input}
                  onChange={(event) => setInput(event.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={loading}
                />
                <div className="assistant-composer__footer">
                  <span>Enter to send · Shift + Enter for a new line</span>
                  <Button type="submit" disabled={loading || !input.trim()}>
                    {loading ? 'Thinking…' : 'Send'}
                  </Button>
                </div>
              </form>
            </section>
          </>
        )}
      </section>
    </div>
  );
}
