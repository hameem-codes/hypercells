import assert from 'node:assert/strict';
import {
  classifyAuthError,
  createEmptyWorkspaceSummary,
  formatRoleLabel,
  getInitials,
  isWorkspaceRoute,
  toStatusBreakdown,
} from '../src/lib/auth/helpers.ts';
import { aggregateDocumentStatus } from '../src/components/workspace/dashboardData.ts';

// 1. Route classification
assert.equal(isWorkspaceRoute('/workspace'), true);
assert.equal(isWorkspaceRoute('/workspace/dashboard'), true);
assert.equal(isWorkspaceRoute('/workspace/documents/review'), true);
assert.equal(isWorkspaceRoute('/sign-in'), false);
assert.equal(isWorkspaceRoute('/'), false);

// 2. Role formatting & initials
assert.equal(formatRoleLabel('administrator'), 'Administrator');
assert.equal(formatRoleLabel('REVIEWER'), 'Reviewer');
assert.equal(getInitials('Syed Mateen'), 'SM');
assert.equal(getInitials('Alice'), 'AL');

// 3. Error classification distinguishes 401 vs network failure
assert.equal(classifyAuthError(401, 'http_401'), 'unauthorized');
assert.equal(classifyAuthError(0, 'network_error'), 'network');
assert.equal(classifyAuthError(0, 'aborted'), 'network');
assert.equal(classifyAuthError(500, 'internal_error'), 'other');

// 4. Empty workspace summary produces zero-safe status breakdown (no NaN)
const empty = createEmptyWorkspaceSummary();
assert.ok(Object.values(empty).every((v) => v === 0));
const breakdown = toStatusBreakdown(empty);
const agg = aggregateDocumentStatus(breakdown);
assert.equal(agg.total, 0);
assert.equal(agg.isEmpty, true);
assert.ok(agg.segments.every((s) => Number.isFinite(s.percentage) && s.percentage === 0));

console.log('All 4 frontend auth/empty-workspace helper assertions passed.');
