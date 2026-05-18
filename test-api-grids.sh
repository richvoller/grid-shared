curl -X POST http://localhost:3000/api/grids \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test Grid",
    "placeId": "test_place",
    "keywords": ["test"],
    "gridSize": 3,
    "pointSpacing": 1000,
    "schedule": {},
    "center": {"lat": 0, "lng": 0},
    "points": [{"lat": 0, "lng": 0, "active": true}]
  }'
