import * as React from 'react';
import { Download, FileText, ImageOff, ScanFace, IdCard } from 'lucide-react';
import { useVerificationAttemptDetail } from './queries';
import type { VerificationArtifact, VerificationIdentityDocument, VerificationProviderEvent } from '@/lib/types';
import { cleanEnum, formatDate, getReasonLabel, shortId, toNum } from '@/lib/format';
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { DetailRow, DetailSection, IdValue } from '@/components/data/detail';
import { VerificationStatusBadge } from '@/components/status';
import { JsonView } from '@/components/data/json-view';
import { cn } from '@/lib/utils';

const ARTIFACT_LABELS: Record<string, string> = {
  VERIFICATION_ARTIFACT_TYPE_SELFIE_IMAGE: 'Selfie image',
  VERIFICATION_ARTIFACT_TYPE_SELFIE_BEST_FRAME: 'Best frame',
  VERIFICATION_ARTIFACT_TYPE_SELFIE_VIDEO: 'Selfie video',
  VERIFICATION_ARTIFACT_TYPE_AADHAAR_PORTRAIT: 'Aadhaar portrait',
  VERIFICATION_ARTIFACT_TYPE_DIGILOCKER_DOCUMENT: 'DigiLocker document',
  VERIFICATION_ARTIFACT_TYPE_PROVIDER_REQUEST: 'Provider request',
  VERIFICATION_ARTIFACT_TYPE_PROVIDER_RESPONSE: 'Provider response',
  VERIFICATION_ARTIFACT_TYPE_LIVENESS_ANALYSIS_REPORT: 'Liveness report',
};

const artifactLabel = (type?: string) => (type && ARTIFACT_LABELS[type]) || cleanEnum(type);

const isImage = (a: VerificationArtifact) =>
  a.contentType?.startsWith('image/') ||
  a.artifactType === 'VERIFICATION_ARTIFACT_TYPE_SELFIE_IMAGE' ||
  a.artifactType === 'VERIFICATION_ARTIFACT_TYPE_SELFIE_BEST_FRAME' ||
  a.artifactType === 'VERIFICATION_ARTIFACT_TYPE_AADHAAR_PORTRAIT';

const isVideo = (a: VerificationArtifact) =>
  a.contentType?.startsWith('video/') || a.artifactType === 'VERIFICATION_ARTIFACT_TYPE_SELFIE_VIDEO';

function formatBytes(value?: string | number): string {
  const n = toNum(value);
  if (!n) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/** Self-contained, controlled sheet that renders the raw evidence for an attempt. */
export function AttemptEvidenceSheet({
  attemptId,
  onOpenChange,
}: {
  attemptId: string | null;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Sheet open={attemptId !== null} onOpenChange={onOpenChange}>
      <SheetContent className="sm:max-w-2xl">{attemptId && <EvidenceBody attemptId={attemptId} />}</SheetContent>
    </Sheet>
  );
}

function EvidenceBody({ attemptId }: { attemptId: string }) {
  const { data, isLoading, isError } = useVerificationAttemptDetail(attemptId);
  const attempt = data?.attempt;
  const artifacts = data?.artifacts ?? [];
  const documents = data?.identityDocuments ?? [];
  const events = data?.providerEvents ?? [];

  const images = artifacts.filter(isImage);
  const videos = artifacts.filter(isVideo);
  const files = artifacts.filter((a) => !isImage(a) && !isVideo(a));
  const isGov = attempt?.verificationType === 'VERIFICATION_TYPE_GOVERNMENT_ID';

  return (
    <>
      <SheetHeader>
        <div className="flex flex-wrap items-center gap-2 pr-8">
          {isGov ? <IdCard className="size-4 text-muted-foreground" /> : <ScanFace className="size-4 text-muted-foreground" />}
          <SheetTitle>{isGov ? 'Aadhaar verification' : 'Selfie verification'}</SheetTitle>
          {attempt && <VerificationStatusBadge status={attempt.status} />}
          {attempt?.provider && <Badge tone="muted">{cleanEnum(attempt.provider)}</Badge>}
        </div>
        <p className="font-mono text-xs text-muted-foreground">{shortId(attemptId, 18)}</p>
      </SheetHeader>

      <SheetBody className="space-y-6">
        {isLoading ? (
          <div className="space-y-4">
            <Skeleton className="mx-auto aspect-[3/4] w-44" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : isError || !attempt ? (
          <p className="text-sm text-muted-foreground">Could not load evidence for this attempt.</p>
        ) : (
          <>
            {(images.length > 0 || videos.length > 0) && (
              <DetailSection title="Captured media">
                <div className="flex flex-wrap gap-4">
                  {images.map((a) => (
                    <ArtifactImage key={a.id} artifact={a} />
                  ))}
                  {videos.map((a) => (
                    <ArtifactVideo key={a.id} artifact={a} />
                  ))}
                </div>
              </DetailSection>
            )}

            {documents.length > 0 && (
              <DetailSection title="Identity document">
                <div className="space-y-3">
                  {documents.map((doc) => (
                    <IdentityDocumentCard key={doc.id} doc={doc} />
                  ))}
                </div>
              </DetailSection>
            )}

            {events.length > 0 && (
              <DetailSection title={isGov ? 'Digio provider data' : 'Provider data'}>
                <div className="space-y-3">
                  {events.map((event) => (
                    <ProviderEventCard key={event.id} event={event} />
                  ))}
                </div>
              </DetailSection>
            )}

            {files.length > 0 && (
              <DetailSection title="Files">
                <div className="divide-y rounded-lg border">
                  {files.map((a) => (
                    <ArtifactFileRow key={a.id} artifact={a} />
                  ))}
                </div>
              </DetailSection>
            )}

            <DetailSection title="Attempt details">
              <div className="divide-y">
                <DetailRow label="Type">{cleanEnum(attempt.verificationType)}</DetailRow>
                <DetailRow label="Status">
                  <VerificationStatusBadge status={attempt.status} />
                </DetailRow>
                {attempt.confidenceScore != null && (
                  <DetailRow label="Confidence">{(attempt.confidenceScore * (attempt.confidenceScore <= 1 ? 100 : 1)).toFixed(0)}%</DetailRow>
                )}
                {(attempt.reasonCode || attempt.failureMessage) && (
                  <DetailRow label="Reason">
                    <span className="text-right">{getReasonLabel(attempt.reasonCode, attempt.failureMessage)}</span>
                  </DetailRow>
                )}
                {attempt.providerReferenceId && (
                  <DetailRow label="Provider ref">
                    <IdValue value={attempt.providerReferenceId} />
                  </DetailRow>
                )}
                {attempt.geoEvidence?.latitude != null && (
                  <DetailRow label="Captured at">
                    <a
                      className="text-primary hover:underline"
                      href={`https://maps.google.com/?q=${attempt.geoEvidence.latitude},${attempt.geoEvidence.longitude}`}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {attempt.geoEvidence.latitude.toFixed(5)}, {attempt.geoEvidence.longitude?.toFixed(5)}
                    </a>
                  </DetailRow>
                )}
                <DetailRow label="Created">{formatDate(attempt.createdAt)}</DetailRow>
                {attempt.completedAt ? <DetailRow label="Completed">{formatDate(attempt.completedAt)}</DetailRow> : null}
              </div>
            </DetailSection>
          </>
        )}
      </SheetBody>
    </>
  );
}

function ArtifactImage({ artifact }: { artifact: VerificationArtifact }) {
  const [error, setError] = React.useState(false);
  const label = artifactLabel(artifact.artifactType);
  return (
    <figure className="space-y-1.5">
      {artifact.deleted || !artifact.url ? (
        <PlaceholderBox note={artifact.deleted ? 'Purged by retention' : 'Unavailable'} />
      ) : error ? (
        <PlaceholderBox note="Failed to load" />
      ) : (
        <a href={artifact.url} target="_blank" rel="noreferrer" title="Open full size">
          <img
            src={artifact.url}
            onError={() => setError(true)}
            alt={label}
            className="max-h-72 w-44 rounded-lg border bg-black object-contain"
          />
        </a>
      )}
      <figcaption className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">{formatBytes(artifact.byteSize)}</span>
      </figcaption>
    </figure>
  );
}

function ArtifactVideo({ artifact }: { artifact: VerificationArtifact }) {
  const label = artifactLabel(artifact.artifactType);
  return (
    <figure className="space-y-1.5">
      {artifact.deleted || !artifact.url ? (
        <PlaceholderBox tall note={artifact.deleted ? 'Purged by retention' : 'Unavailable'} />
      ) : (
        <div className="w-44 overflow-hidden rounded-lg border bg-black">
          <video src={artifact.url} controls playsInline className="aspect-[3/4] w-full bg-black object-contain" />
        </div>
      )}
      <figcaption className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium">{label}</span>
        <span className="text-muted-foreground">{formatBytes(artifact.byteSize)}</span>
      </figcaption>
    </figure>
  );
}

function PlaceholderBox({ note, tall }: { note: string; tall?: boolean }) {
  return (
    <div
      className={cn(
        'flex w-44 flex-col items-center justify-center gap-2 rounded-lg border bg-muted text-muted-foreground',
        tall ? 'aspect-[3/4]' : 'h-56',
      )}
    >
      <ImageOff className="size-5" />
      <span className="text-xs">{note}</span>
    </div>
  );
}

function IdentityDocumentCard({ doc }: { doc: VerificationIdentityDocument }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="mb-2 flex items-center gap-2">
        <span className="text-sm font-semibold">{doc.displayName || cleanEnum(doc.documentType) || 'Document'}</span>
        {doc.status && <Badge tone={doc.status === 'active' ? 'success' : 'muted'}>{cleanEnum(doc.status)}</Badge>}
      </div>
      <div className="divide-y">
        {doc.maskedIdentifier && <DetailRow label="Identifier">{doc.maskedIdentifier}</DetailRow>}
        <DetailRow label="Type">{cleanEnum(doc.documentType) || '—'}</DetailRow>
        {doc.issuer && <DetailRow label="Issuer">{doc.issuer}</DetailRow>}
        {doc.provider && <DetailRow label="Provider">{cleanEnum(doc.provider)}</DetailRow>}
        {doc.verifiedAt ? <DetailRow label="Verified">{formatDate(doc.verifiedAt)}</DetailRow> : null}
        {doc.expiresAt ? <DetailRow label="Expires">{formatDate(doc.expiresAt)}</DetailRow> : null}
      </div>
    </div>
  );
}

function ProviderEventCard({ event }: { event: VerificationProviderEvent }) {
  return (
    <div className="rounded-lg border p-3">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium">{event.eventType || cleanEnum(event.provider) || 'Event'}</span>
        {event.status && <Badge tone={event.status === 'processed' ? 'success' : event.status === 'failed' ? 'destructive' : 'muted'}>{event.status}</Badge>}
        {event.receivedAt ? <span className="text-xs text-muted-foreground">{formatDate(event.receivedAt)}</span> : null}
      </div>
      {event.error && <p className="mb-2 text-xs text-destructive">{event.error}</p>}
      <JsonView json={event.payloadJson} />
    </div>
  );
}

function ArtifactFileRow({ artifact }: { artifact: VerificationArtifact }) {
  return (
    <div className="flex items-center justify-between gap-3 p-3 text-sm">
      <div className="flex min-w-0 items-center gap-2">
        <FileText className="size-4 shrink-0 text-muted-foreground" />
        <span className="truncate font-medium">{artifactLabel(artifact.artifactType)}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{formatBytes(artifact.byteSize)}</span>
      </div>
      {artifact.deleted || !artifact.url ? (
        <span className="text-xs text-muted-foreground">{artifact.deleted ? 'Purged' : 'Unavailable'}</span>
      ) : (
        <a
          href={artifact.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-primary hover:underline"
        >
          <Download className="size-3.5" /> Open
        </a>
      )}
    </div>
  );
}
