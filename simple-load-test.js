// Load test - Target 1000 req/min
import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  stages: [
    { duration: '10s', target: 40 },  // Ramp up
    { duration: '60s', target: 40 },  // 1000 req/min target
    { duration: '10s', target: 0 },  // Ramp down
  ],
  thresholds: {
    'http_req_duration': ['p(95)<10000'],
    'http_req_failed': ['rate<0.05'], // Allow 5% failures
  },
};

const htmlContent = '<html><body><h1>Test</h1></body></html>';

export default function () {
  const response = http.post(
    'http://localhost:8080/render',
    JSON.stringify({ html: htmlContent, pdfVersion: '1.7' }),
    { headers: { 'Content-Type': 'application/json' }, timeout: '15s' }
  );

  check(response, {
    'status 200': (r) => r.status === 200,
    'status valid': (r) => [200, 429, 500].includes(r.status),
  });
  
  sleep(1);
}
