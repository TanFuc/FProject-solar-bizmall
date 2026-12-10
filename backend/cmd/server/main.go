package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"runtime"
	"syscall"
	"time"

	"bmsolar-backend/internal/common/middleware"
	"bmsolar-backend/internal/config"
	"bmsolar-backend/internal/database"
	"bmsolar-backend/internal/database/models"
	"bmsolar-backend/internal/database/seed"
	"bmsolar-backend/internal/modules/adminops"
	"bmsolar-backend/internal/modules/assistant"
	"bmsolar-backend/internal/modules/catalog"
	"bmsolar-backend/internal/modules/cms"
	"bmsolar-backend/internal/modules/editorial"
	"bmsolar-backend/internal/modules/identity"
	"bmsolar-backend/internal/modules/leads"
	"bmsolar-backend/internal/modules/media"
	"bmsolar-backend/internal/modules/projects"
	"bmsolar-backend/internal/modules/seo"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
	"go.uber.org/automaxprocs/maxprocs"
)

func main() {
	seedHome := len(os.Args) == 2 && os.Args[1] == "seed-home"
	seedPricing := len(os.Args) == 2 && os.Args[1] == "seed-pricing"
	seedHeaderPreview := len(os.Args) == 2 && os.Args[1] == "seed-header-preview"
	bootstrap := len(os.Args) == 2 && os.Args[1] == "bootstrap"
	cfg := config.Load()
	if seedHeaderPreview && cfg.Env != "development" {
		panic("seed-header-preview requires APP_ENV=development")
	}
	if cfg.Env == "production" {
		access := os.Getenv("JWT_ACCESS_SECRET")
		refresh := os.Getenv("JWT_REFRESH_SECRET")
		if len(access) < 32 || len(refresh) < 32 || access == refresh {
			panic("production requires two distinct JWT secrets of at least 32 characters")
		}
	}

	// Initialize structured JSON logger
	logHandler := slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: slog.LevelInfo,
	})
	logger := slog.New(logHandler)
	slog.SetDefault(logger)

	// 1. Optimize GOMAXPROCS for Production / Containers
	if cfg.RuntimeGOMAXPROCS > 0 {
		prev := runtime.GOMAXPROCS(cfg.RuntimeGOMAXPROCS)
		logger.Info("runtime_procs_configured_manually",
			slog.Int("gomaxprocs", cfg.RuntimeGOMAXPROCS),
			slog.Int("previous_gomaxprocs", prev),
		)
	} else {
		// Automatically set GOMAXPROCS to match Linux Container CPU quota
		undo, err := maxprocs.Set(maxprocs.Logger(func(format string, args ...any) {
			logger.Info("automaxprocs_optimized", slog.String("msg", fmt.Sprintf(format, args...)))
		}))
		defer undo()
		if err != nil {
			logger.Warn("automaxprocs_detection_warning", slog.Any("error", err))
		}
		logger.Info("runtime_procs_auto_detected", slog.Int("gomaxprocs", runtime.GOMAXPROCS(0)))
	}

	// 2. Application Instance Lock (if configured)
	var lockFile *os.File
	releaseInstanceLock := func() {
		if lockFile == nil {
			return
		}
		_ = lockFile.Close()
		if err := os.Remove(cfg.AppInstanceLockPath); err != nil {
			logger.Warn("instance_lock_release_failed", slog.String("path", cfg.AppInstanceLockPath), slog.Any("error", err))
			return
		}
		logger.Info("instance_lock_released", slog.String("path", cfg.AppInstanceLockPath))
	}
	if cfg.AppInstanceLockPath != "" {
		f, err := os.OpenFile(cfg.AppInstanceLockPath, os.O_CREATE|os.O_EXCL|os.O_WRONLY, 0600)
		if err != nil {
			logger.Error("instance_lock_failed_another_process_running",
				slog.String("path", cfg.AppInstanceLockPath),
				slog.Any("error", err),
			)
			os.Exit(1)
		}
		lockFile = f
		_, _ = lockFile.WriteString(fmt.Sprintf("%d\n", os.Getpid()))
		logger.Info("instance_lock_acquired", slog.String("path", cfg.AppInstanceLockPath))
	}

	logger.Info("starting_server",
		slog.String("port", cfg.Port),
		slog.String("env", cfg.Env),
		slog.String("database_driver", cfg.DBDriver),
		slog.String("storage_provider", cfg.StorageProvider),
		slog.String("image_base_url", cfg.GetImageBaseURL()),
		slog.Int("rate_limit_rps", cfg.RateLimitRPS),
		slog.Int("max_upload_mb", cfg.MaxUploadMB),
	)

	// 3. Database connection and migrations
	db, err := database.Connect(cfg, logger)
	if err != nil {
		logger.Error("failed_to_initialize_database", slog.Any("error", err))
		releaseInstanceLock()
		os.Exit(1)
	}
	if seedHome || bootstrap || seedPricing || seedHeaderPreview {
		var err error
		if bootstrap {
			err = seed.Bootstrap(db, os.Getenv("BMSOLAR_ADMIN_EMAIL"), os.Getenv("BMSOLAR_ADMIN_PASSWORD"))
		} else if seedPricing || seedHeaderPreview {
			err = seed.Pricing(db)
			if err == nil && seedHeaderPreview {
				err = seed.CatalogPreview(db)
			}
			if err == nil {
				err = seed.StorefrontNavigation(db)
			}
			if err == nil {
				err = seed.PricingMenuDetails(db)
			}
			if err == nil {
				err = seed.ProductPhotos(db)
			}
			if err == nil {
				err = seed.PricingCatalog(db, cfg)
			}
			if err == nil {
				err = seed.AboutDetails(db)
			}
			if err == nil {
				err = seed.SeedAssistantConfigs(db)
			}
		} else {
			err = seed.SeedHomepage(db, nil, []string{})
		}
		releaseInstanceLock()
		if err != nil {
			logger.Error("seed_failed", slog.Any("error", err))
			os.Exit(1)
		}
		logger.Info("seed_complete")
		return
	}

	// Baseline seeding for solutions, contact channels & navigation submenus
	if cfg.Env != "production" {
		if err := seed.SeedAll(db, cfg); err != nil {
			logger.Warn("seed_baseline_warning", slog.Any("error", err))
		}
	} else {
		// On production, only bootstrap starter Trợ lý AI configs & Turnkey Packages when their tables are
		// completely empty so customer-facing modules work out-of-the-box without ever overwriting admin edits.
		var assistantCount int64
		if err := db.Model(&models.AssistantConfig{}).Count(&assistantCount).Error; err == nil && assistantCount == 0 {
			if err := seed.SeedAssistantConfigs(db); err != nil {
				logger.Warn("seed_assistant_baseline_warning", slog.Any("error", err))
			} else {
				logger.Info("seed_assistant_configs_initialized")
			}
		}
		var turnkeyCount int64
		if err := db.Model(&models.TurnkeyPackage{}).Count(&turnkeyCount).Error; err == nil && turnkeyCount == 0 {
			if err := seed.SeedTurnkeyPackages(db); err != nil {
				logger.Warn("seed_turnkey_baseline_warning", slog.Any("error", err))
			} else {
				logger.Info("seed_turnkey_packages_initialized")
			}
		}
	}

	// 4. Redis Client & Caching Store
	redisClient, redisStore := database.ConnectRedis(cfg, logger)
	if redisClient != nil {
		defer redisClient.Close()
	}

	// 5. Router setup
	r := chi.NewRouter()

	r.Use(middleware.RequestID)
	r.Use(middleware.ClientIP)
	r.Use(middleware.Logger(logger))
	r.Use(middleware.Recoverer(logger))
	r.Use(chimw.Compress(5, "application/json", "text/plain", "text/html", "application/xml"))
	r.Use(middleware.CORS(cfg.CorsAllowedOrigins))

	// Concurrency limiting (if configured > 0)
	if cfg.MaxConcurrentRequests > 0 {
		r.Use(middleware.MaxConcurrent(cfg.MaxConcurrentRequests))
		logger.Info("concurrency_limit_enabled", slog.Int("max_concurrent", cfg.MaxConcurrentRequests))
	}

	// Distributed or in-memory Rate Limiter
	r.Use(middleware.RateLimiter(redisStore, cfg.RateLimitRPS))

	// Health check probes (outside /api)
	r.Get("/health/live", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"status":    "ok",
			"timestamp": time.Now().UTC().Format(time.RFC3339),
		})
	})

	r.Get("/health/ready", func(w http.ResponseWriter, r *http.Request) {
		sqlDB, err := db.DB()
		if err != nil || sqlDB.Ping() != nil {
			w.WriteHeader(http.StatusServiceUnavailable)
			_ = json.NewEncoder(w).Encode(map[string]any{
				"status":   "degraded",
				"database": "unreachable",
			})
			return
		}

		redisStatus := "disabled_or_inmemory"
		if redisClient != nil {
			ctx, cancel := context.WithTimeout(r.Context(), 1*time.Second)
			defer cancel()
			if redisClient.Ping(ctx).Err() == nil {
				redisStatus = "connected"
			} else {
				redisStatus = "unreachable"
			}
		}

		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]any{
			"status":    "ready",
			"database":  "connected",
			"redis":     redisStatus,
			"timestamp": time.Now().UTC().Format(time.RFC3339),
		})
	})

	// Public media static delivery (serves local storage)
	mediaHandler := media.NewHandler(db, cfg)
	r.Get("/media/{key}", mediaHandler.ServeFile)

	// API v1 Routes
	r.Route("/api/v1", func(api chi.Router) {
		// Identity & Auth
		identityHandler := identity.NewHandler(db, cfg)
		identityHandler.RegisterRoutes(api)

		// Media
		mediaHandler.RegisterRoutes(api)

		// CMS (Site Shell, Navigation, Theme, Branches, Pages Publishing)
		cmsHandler := cms.NewHandler(db, cfg)
		cmsHandler.RegisterRoutes(api)

		// Product Catalog
		catalogHandler := catalog.NewHandler(db, cfg)
		catalogHandler.RegisterRoutes(api)

		// Projects
		projectsHandler := projects.NewHandler(db, cfg)
		projectsHandler.RegisterRoutes(api)

		// Editorial / Articles
		editorialHandler := editorial.NewHandler(db, cfg)
		editorialHandler.RegisterRoutes(api)

		// Leads CRM
		leadsHandler := leads.NewHandler(db, cfg)
		leadsHandler.RegisterRoutes(api)

		// SEO & Sitemaps
		seoHandler := seo.NewHandler(db, cfg)
		seoHandler.RegisterRoutes(api)

		// BM SOLAR Assistant (Guided FAQ & Contextual Intro)
		assistantHandler := assistant.NewHandler(db, cfg)
		assistantHandler.RegisterRoutes(api)

		// Unified Admin Bulk, Template, Export & Import Operations
		adminOpsHandler := adminops.NewHandler(db, cfg)
		adminOpsHandler.RegisterRoutes(api)
	})

	// Server instance
	addr := net.JoinHostPort(os.Getenv("BMSOLAR_BIND_ADDRESS"), cfg.Port)
	server := &http.Server{
		Addr:         addr,
		Handler:      r,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 30 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	// Graceful shutdown channel
	shutdownChan := make(chan os.Signal, 1)
	signal.Notify(shutdownChan, os.Interrupt, syscall.SIGTERM)

	go func() {
		logger.Info("server_listening", slog.String("addr", addr))
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			logger.Error("server_fatal_error", slog.Any("error", err))
		}
	}()

	<-shutdownChan
	logger.Info("shutting_down_gracefully")

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if err := server.Shutdown(ctx); err != nil {
		logger.Error("server_shutdown_failed", slog.Any("error", err))
	} else {
		logger.Info("server_stopped_cleanly")
	}

	// Release instance lock if acquired
	releaseInstanceLock()
}
