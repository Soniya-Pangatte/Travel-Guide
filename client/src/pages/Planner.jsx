import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import Container from '../components/common/Container';
import SectionHeading from '../components/common/SectionHeading';
import ApiState from '../components/common/ApiState';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import BudgetChart from '../components/planner/BudgetChart';
import ItineraryDayCard from '../components/planner/ItineraryDayCard';
import PlannerForm from '../components/planner/PlannerForm';
import ItineraryMapSection from '../components/maps/ItineraryMapSection';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { createTrip, estimateBudget, generateItinerary } from '../services/api';
import { exportItineraryPdf } from '../utils/pdfExport';

const PENDING_ITINERARY_KEY = 'roveindia_pending_itinerary';
const PENDING_PLANNER_FORM_KEY = 'roveindia_pending_planner_form';

const initialValues = {
  origin: '',
  destination: '',
  startDate: '',
  endDate: '',
  days: '5',
  people: '2',
  budget: '50000',
  budgetCategory: 'mid',
  accommodationPreference: 'mid-range',
  tripType: 'couple',
  travelMode: 'flexible',
  preferences: [],
};

function PlannerSkeleton() {
  return (
    <div className="planner-result-skeleton" role="status" aria-label="Generating itinerary">
      <div className="planner-result-skeleton__line planner-result-skeleton__line--short" />
      <div className="planner-result-skeleton__line planner-result-skeleton__line--title" />
      <div className="planner-result-skeleton__line" />
      {[1, 2, 3].map((day) => (
        <div className="planner-result-skeleton__day" key={day}>
          <span />
          <div><i /><i /><i /></div>
        </div>
      ))}
    </div>
  );
}

function ItineraryResult({ itinerary, savedId, isFallback, saving, user, onRegenerate, onSaveManual }) {
  return (
    <section className="itinerary-result" aria-labelledby="itinerary-title">
      <div className="itinerary-result__header">
        <div>
          <p className="bv-section-heading__eyebrow">
            Your journey, thoughtfully mapped
          </p>
          <h2 id="itinerary-title">{itinerary.title || 'Your personalized itinerary'}</h2>
          {itinerary.summary && <p className="itinerary-result__summary">{itinerary.summary}</p>}
          <div className="itinerary-result__badges">
            {isFallback ? (
              <Badge variant="accent">Catalog Fallback Plan (Live AI unavailable)</Badge>
            ) : (
              <Badge variant="brand">AI Generated · Database Grounded</Badge>
            )}
            {itinerary.groundedReferences?.places?.length > 0 && (
              <Badge variant="brand">
                {itinerary.groundedReferences.places.length} verified catalog places matched
              </Badge>
            )}
          </div>
        </div>
        <div className="itinerary-result__actions">
          <Button variant="secondary" type="button" onClick={onRegenerate}>Regenerate</Button>
          <Button variant="secondary" type="button" onClick={() => exportItineraryPdf(itinerary)}>
            Export PDF
          </Button>
          {savedId ? (
            <Link className="bv-button bv-button--primary" to={`/trips/${savedId}`}>Edit &amp; View in My Trips</Link>
          ) : user ? (
            <Button type="button" disabled={saving} onClick={onSaveManual}>
              {saving ? 'Saving…' : 'Save itinerary'}
            </Button>
          ) : (
            <Link className="bv-button bv-button--primary" to="/login" state={{ from: { pathname: '/planner' } }}>
              Sign in to save
            </Link>
          )}
        </div>
      </div>

      {itinerary.highlights?.length > 0 && (
        <section className="itinerary-highlights" aria-labelledby="itinerary-highlights-title">
          <h3 id="itinerary-highlights-title">Journey highlights</h3>
          <ul>{itinerary.highlights.map((highlight) => <li key={highlight}>{highlight}</li>)}</ul>
        </section>
      )}

      {itinerary.dayPlans?.length > 0 ? (
        <div className="itinerary-days">
          {itinerary.dayPlans.map((dayPlan, index) => (
            <ItineraryDayCard key={`${dayPlan.day || index}-${dayPlan.title || ''}`} dayPlan={dayPlan} />
          ))}
        </div>
      ) : (
        <p className="planner-empty-result" role="status">The itinerary response did not include day-by-day plans.</p>
      )}

      <BudgetChart costBreakdown={itinerary.costBreakdown} budgetAnalysis={itinerary.budgetAnalysis} />

      <ItineraryMapSection dayPlans={itinerary.dayPlans} groundedReferences={itinerary.groundedReferences} />

      {(itinerary.travelTips?.length > 0 || itinerary.bestTimeToVisit || itinerary.packingEssentials?.length > 0) && (
        <section className="itinerary-tips itinerary-tips--standalone" aria-labelledby="itinerary-tips-title">
          <SectionHeading id="itinerary-tips-title" eyebrow="Before you go" title="Travel suggestions" />
          <ul>{(itinerary.travelTips || []).map((tip) => <li key={tip}>{tip}</li>)}</ul>
          {itinerary.bestTimeToVisit && <p><strong>Best time:</strong> {itinerary.bestTimeToVisit}</p>}
          {itinerary.packingEssentials?.length > 0 && <p><strong>Packing:</strong> {itinerary.packingEssentials.join(', ')}</p>}
        </section>
      )}
    </section>
  );
}

export default function Planner() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const destinationParam = searchParams.get('destination') || '';
  const [values, setValues] = useState(() => {
    try {
      const savedDraft = window.sessionStorage.getItem(PENDING_PLANNER_FORM_KEY);
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft);
        return {
          ...initialValues,
          ...parsed,
          destination: destinationParam || parsed.destination || '',
        };
      }
    } catch {
      window.sessionStorage.removeItem(PENDING_PLANNER_FORM_KEY);
    }
    return {
      ...initialValues,
      destination: destinationParam,
    };
  });
  const [requestParams, setRequestParams] = useState(null);
  const [itinerary, setItinerary] = useState(null);
  const [savedId, setSavedId] = useState(null);
  const [isFallback, setIsFallback] = useState(false);
  const [savingManual, setSavingManual] = useState(false);
  const [budgetPreview, setBudgetPreview] = useState(null);
  const [estimatingBudget, setEstimatingBudget] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { user } = useAuth();
  const { notify } = useToast();

  useEffect(() => {
    if (destinationParam) {
      setValues((current) => (current.destination ? current : { ...current, destination: destinationParam }));
    }
  }, [destinationParam]);

  useEffect(() => {
    if (user?.preferences?.length) {
      setValues((current) => (current.preferences.length ? current : { ...current, preferences: user.preferences }));
    }
  }, [user]);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(PENDING_ITINERARY_KEY);
      if (raw && !itinerary) {
        const parsed = JSON.parse(raw);
        if (parsed?.itinerary) {
          setItinerary(parsed.itinerary);
          setRequestParams(parsed.requestParams || null);
          if (parsed.values) setValues(parsed.values);
        }
      }
    } catch {
      window.sessionStorage.removeItem(PENDING_ITINERARY_KEY);
    }
  }, []);

  async function handleQuickBudgetEstimate() {
    setEstimatingBudget(true);
    try {
      const data = await estimateBudget({
        destination: values.destination.trim() || undefined,
        days: Number(values.days) || 5,
        people: Number(values.people) || 2,
        travelMode: values.travelMode,
        budgetCategory: values.budgetCategory,
      });
      setBudgetPreview(data.estimate);
    } catch (requestError) {
      notify(requestError?.message || 'Unable to estimate budget.', 'error');
    } finally {
      setEstimatingBudget(false);
    }
  }

  async function generate(params) {
    if (!user) {
      try {
        window.sessionStorage.setItem(PENDING_PLANNER_FORM_KEY, JSON.stringify(values));
      } catch {}
      setError('Please sign in to generate and save personalized AI itineraries.');
      return;
    }

    setRequestParams(params);
    setLoading(true);
    setError('');
    setItinerary(null);
    setSavedId(null);
    setIsFallback(false);
    try {
      const response = await generateItinerary(params);
      setItinerary(response.itinerary);
      setSavedId(response.savedId || null);
      setIsFallback(Boolean(response.isFallback));
      if (response.savedId) {
        window.sessionStorage.removeItem(PENDING_ITINERARY_KEY);
        window.sessionStorage.removeItem(PENDING_PLANNER_FORM_KEY);
        notify(
          response.isFallback
            ? 'Catalog-grounded fallback itinerary created & saved.'
            : 'Itinerary generated and saved to My Trips.',
          'success',
        );
      }
    } catch (requestError) {
      setError(requestError?.message || "We couldn't build this itinerary. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  async function saveManual() {
    if (!itinerary || !user) return;
    setSavingManual(true);
    try {
      const response = await createTrip({
        title: itinerary.title || `${values.destination || 'India'} Itinerary`,
        summary: itinerary.summary,
        origin: values.origin.trim() || undefined,
        states: requestParams?.destination ? [requestParams.destination] : [values.destination].filter(Boolean),
        tripType: requestParams?.tripType || values.tripType,
        accommodationPreference: requestParams?.accommodationPreference || values.accommodationPreference,
        days: requestParams?.days || Number(values.days) || 1,
        people: requestParams?.people || Number(values.people) || 1,
        budget: {
          total: requestParams?.budget || Number(values.budget),
          category: requestParams?.budgetCategory || values.budgetCategory,
        },
        dayPlans: itinerary.dayPlans,
        costBreakdown: itinerary.costBreakdown,
        budgetAnalysis: itinerary.budgetAnalysis,
        groundedReferences: itinerary.groundedReferences,
        highlights: itinerary.highlights,
        travelTips: itinerary.travelTips,
        packingEssentials: itinerary.packingEssentials,
        bestTimeToVisit: itinerary.bestTimeToVisit,
        isAIGenerated: true,
      });
      setSavedId(response.trip._id);
      window.sessionStorage.removeItem(PENDING_ITINERARY_KEY);
      notify('Itinerary saved to My Trips.', 'success');
    } catch (requestError) {
      notify(requestError?.message || 'Unable to save this itinerary.', 'error');
    } finally {
      setSavingManual(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    const params = {
      origin: values.origin.trim() || undefined,
      destination: values.destination.trim(),
      startDate: values.startDate || undefined,
      endDate: values.endDate || undefined,
      days: Number(values.days),
      people: Number(values.people),
      budget: Number(values.budget),
      budgetCategory: values.budgetCategory,
      accommodationPreference: values.accommodationPreference,
      tripType: values.tripType,
      travelMode: values.travelMode,
      preferences: values.preferences,
    };
    generate(params);
  }

  return (
    <div className="planner-page">
      <section className="planner-intro" aria-labelledby="planner-page-title">
        <Container>
          <SectionHeading
            id="planner-page-title"
            eyebrow="AI Travel Intelligence"
            title="Plan your journey with AI"
            description="Build a database-grounded, budget-aware itinerary across India with day-by-day activities, stays, and cost optimization."
            level={1}
          />
          {!user && (
            <div className="planner-auth-banner" role="status">
              <p>
                <strong>Sign in required for AI generation.</strong> You can preview budget estimates below or sign in to generate and save full itineraries.
              </p>
              <Link
                className="bv-button bv-button--secondary"
                to="/login"
                state={{ from: location }}
                onClick={() => {
                  try {
                    window.sessionStorage.setItem(PENDING_PLANNER_FORM_KEY, JSON.stringify(values));
                  } catch {}
                }}
              >
                Sign in to plan
              </Link>
            </div>
          )}
          <PlannerForm
            values={values}
            onChange={setValues}
            onSubmit={submit}
            loading={loading}
            budgetPreview={budgetPreview}
            estimatingBudget={estimatingBudget}
            onEstimateBudget={handleQuickBudgetEstimate}
          />
        </Container>
      </section>

      {(loading || error || itinerary) && (
        <section className="planner-output section-space" aria-labelledby="planner-output-title">
          <Container>
            {loading ? (
              <>
                <p className="bv-section-heading__eyebrow" id="planner-output-title">Working on your route</p>
                <PlannerSkeleton />
              </>
            ) : error ? (
              <div className="planner-error-wrap">
                <ApiState
                  loading={false}
                  error={error}
                  errorMessage={error}
                  empty={false}
                  onRetry={() => requestParams && generate(requestParams)}
                />
                <p className="planner-error-note">Your trip details are still here; retry when ready.</p>
              </div>
            ) : itinerary ? (
              <ItineraryResult
                itinerary={itinerary}
                savedId={savedId}
                isFallback={isFallback}
                saving={savingManual}
                user={user}
                onRegenerate={() => requestParams && generate(requestParams)}
                onSaveManual={saveManual}
              />
            ) : null}
          </Container>
        </section>
      )}
    </div>
  );
}
