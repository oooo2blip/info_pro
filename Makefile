.PHONY: dev backend frontend install

install:
	cd backend && pip3 install -r requirements.txt
	cd frontend && npm install

backend:
	cd backend && python3 -m uvicorn src.main:app --reload --port 8000

frontend:
	cd frontend && npm run dev

dev:
	@echo "Run in two terminals:"
	@echo "  make backend"
	@echo "  make frontend"
