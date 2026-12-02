package seed

import (
	"crypto/sha256"
	"fmt"

	"bmsolar-backend/internal/database/models"
	"github.com/oklog/ulid/v2"
	"gorm.io/gorm"
)

type equipmentReference struct {
	label string
	path  string
	note  string
}

type equipmentReferenceGroup struct {
	equipmentReference
	series []equipmentReference
}

func seedEquipmentReferences(tx *gorm.DB, tab models.NavigationItem, category string) error {
	for order, brand := range equipmentReferences[category] {
		group, created, err := seedEquipmentReference(tx, tab, brand.equipmentReference, 100+order, true)
		if err != nil {
			return fmt.Errorf("seed equipment group %s: %w", brand.label, err)
		}
		for index, series := range brand.series {
			if _, _, err := seedEquipmentReference(tx, group, series, index, created); err != nil {
				return fmt.Errorf("seed equipment series %s: %w", series.label, err)
			}
		}
	}
	return nil
}

var brandLogoByLabel = map[string]string{
	"AIKO Solar":     "/images/brands/aiko.webp",
	"Panasonic":      "/images/brands/panasonic.webp",
	"Trina Solar":    "/images/brands/trina.webp",
	"Risen Solar":    "/images/brands/risen.webp",
	"Canadian Solar": "/images/brands/canadian-solar.webp",
	"Tongwei Solar":  "/images/brands/tongwei.webp",
	"JA Solar":       "/images/brands/ja-solar.webp",
	"LONGi Solar":    "/images/brands/longi.png",
	"Sigenergy":      "/images/brands/sigenergy.webp",
	"Hoymiles":       "/images/brands/hoymiles.webp",
	"Huawei":         "/images/brands/huawei.webp",
	"Sungrow":        "/images/brands/sungrow.webp",
	"Solis":          "/images/brands/solis.webp",
	"Anker SOLIX":    "/images/brands/anker.webp",
	"FIMER":          "/images/brands/fimer.webp",
	"Victron Energy": "/images/brands/victron.webp",
	"Deye":           "/images/brands/deye.png",
	"BYD":            "/images/brands/byd.webp",
	"Dyness":         "/images/brands/dyness.webp",
	"AlphaESS":       "/images/brands/alphaess.webp",
	"Sunkean":        "/images/brands/sunkean.webp",
}

func seedEquipmentReference(tx *gorm.DB, parent models.NavigationItem, reference equipmentReference, order int, create bool) (models.NavigationItem, bool, error) {
	template := pricingNode(parent, reference.label, reference.note, "", order)
	if logo := brandLogoByLabel[reference.label]; logo != "" {
		template.ImageURL = &logo
	}
	// A stable ID means edits to the label or destination survive later seeds.
	digest := sha256.Sum256([]byte("equipment-reference/" + parent.ID + "/" + reference.path))
	var seedID ulid.ULID
	copy(seedID[:], digest[:])
	template.ID = seedID.String()
	href := "/gia-thiet-bi/danh-muc/" + template.ID
	template.TargetRef = &href
	var item models.NavigationItem
	if err := tx.Model(&models.NavigationItem{}).Where("id = ? AND (image_url LIKE ? OR image_url LIKE ?)",
		template.ID, "https://vietnamsolar.vn/%", "http://vietnamsolar.vn/%").Update("image_url", nil).Error; err != nil {
		return item, false, err
	}
	if template.ImageURL != nil {
		if err := tx.Model(&models.NavigationItem{}).Where("id = ? AND (image_url IS NULL OR image_url = '' OR image_url LIKE '/images/brands/%.svg')", template.ID).
			Update("image_url", *template.ImageURL).Error; err != nil {
			return item, false, err
		}
	}
	if err := tx.Model(&models.NavigationItem{}).Where("id = ? AND target_kind = ?", template.ID, "externalUrl").Updates(map[string]interface{}{
		"target_kind": "internalRoute", "target_ref": href, "external_url": nil,
	}).Error; err != nil {
		return item, false, err
	}
	// Existing groups get migrated without recreating child links removed in Admin.
	if !create {
		return item, false, nil
	}
	result := tx.Where("id = ?", template.ID).Attrs(template).FirstOrCreate(&item)
	return item, result.RowsAffected > 0, result.Error
}

// Equipment and series names are editable directory entries, outside the sellable catalog.
var equipmentReferences = map[string][]equipmentReferenceGroup{
	"tam-pin-nang-luong-mat-troi": {
		{equipmentReference{"AIKO Solar", "thuong-hieu/aiko", ""}, []equipmentReference{
			{"Stellar Series", "stellar-series", "640–800 Wp"},
			{"Comet Series", "series-comet", "610–690 Wp"},
			{"Neostar Series", "neostar-series", "660–760 Wp"},
			{"Nebular Series", "nebular-series", "450 Wp"},
		}},
		{equipmentReference{"Panasonic", "thuong-hieu/panasonic", "Nhật Bản"}, []equipmentReference{
			{"Panasonic 620 Wp", "tam-pin-nang-luong-mat-troi-panasonic-620wp-n-type-topcon", "N-type TOPCon"},
		}},
		{equipmentReference{"Trina Solar", "thuong-hieu/trina", ""}, []equipmentReference{
			{"Vertex N", "trina-ntype-topcon-vertexn", "N-type TOPCon"},
		}},
		{equipmentReference{"Risen Solar", "thuong-hieu/risen", ""}, []equipmentReference{
			{"HJT Hyper-ion", "risen-ntype-hjt-ion", "N-type HJT"},
			{"HJT Hyper-ion Pro", "risen-ntype-hjt-ion-pro", "N-type HJT"},
			{"TOPCon Series", "risen-ntype-topcon", "N-type TOPCon"},
		}},
		{equipmentReference{"Canadian Solar", "thuong-hieu/canadian-solar", ""}, []equipmentReference{
			{"TOPBiHiKu 6", "topbihiku-6-series", "N-type TOPCon"},
			{"TOPBiHiKu 7", "topbihiku-7-series", "N-type TOPCon"},
		}},
		{equipmentReference{"Tongwei Solar", "thuong-hieu/tongwei", ""}, []equipmentReference{
			{"Tongwei TOPCon", "tongwei-ntype-topcon", "N-type TOPCon"},
		}},
		{equipmentReference{"JA Solar", "thuong-hieu/ja-solar", ""}, []equipmentReference{
			{"DeepBlue 4.0 Pro", "ja-solar-deepblue-4-pro", "N-type TOPCon"},
		}},
	},
	"bien-tan-inverter": {
		{equipmentReference{"Sigenergy", "thuong-hieu/sigenergy", ""}, []equipmentReference{
			{"Inverter hòa lưới", "inverter-sigenergy-hoa-luoi", ""},
			{"Inverter hybrid", "inverter-sigenergy-hybrid", ""},
			{"Tủ điện", "tu-dien-sigenergy", ""},
			{"Phụ kiện", "phu-kien-sigenergy", ""},
		}},
		{equipmentReference{"Hoymiles", "thuong-hieu/hoymiles", ""}, []equipmentReference{
			{"Hệ đồng bộ Hoymiles", "all-in-one-hoymiles", ""},
		}},
		{equipmentReference{"Huawei", "inverter-huawei", ""}, []equipmentReference{
			{"Inverter hybrid", "inverter-huawei-hybrid", ""},
			{"Inverter hòa lưới", "inverter-huawei-hoa-luoi", ""},
		}},
		{equipmentReference{"Sungrow", "thuong-hieu/sungrow", ""}, []equipmentReference{
			{"Inverter hòa lưới", "inverter-hoa-luoi-sungrow", ""},
		}},
		{equipmentReference{"Solis", "thuong-hieu/solis", ""}, []equipmentReference{
			{"Inverter hybrid", "inverter-solis-hybrid", ""},
			{"Inverter hòa lưới", "inverter-solis-hoa-luoi", ""},
			{"Inverter độc lập", "inverter-solis-doc-lap", ""},
			{"Phụ kiện", "phu-kien-solis", ""},
		}},
		{equipmentReference{"Anker SOLIX", "anker-solix", ""}, []equipmentReference{
			{"Solarbank 3", "bo-luu-tru-dien-mat-troi-anker-solix-solarbank-3", ""},
		}},
		{equipmentReference{"FIMER", "fimer", "Italia"}, nil},
		{equipmentReference{"Victron Energy", "victron-energy", "Hà Lan"}, nil},
	},
	"pin-luu-tru-lithium": {
		{equipmentReference{"BYD", "lithium-byd", ""}, []equipmentReference{
			{"Lưu trữ hộ gia đình", "byd-luu-tru-cho-ho-gia-dinh", ""},
			{"Lưu trữ doanh nghiệp", "byd-luu-tru-cho-doanh-nghiep-va-nha-xuong", ""},
		}},
		{equipmentReference{"Solis", "lithium-solis", ""}, []equipmentReference{
			{"IntelliHouse", "luu-tru-lithium-solis-intellihouse", ""},
			{"EverCore", "luu-tru-lithium-solis-evercore", ""},
			{"IntelliHome", "luu-tru-lithium-solis-intellihome", ""},
			{"FlexAIO", "luu-tru-lithium-solis-flexaio", ""},
		}},
		{equipmentReference{"Sigenergy", "luu-tru-lithium-sigen", ""}, nil},
		{equipmentReference{"Huawei", "lithium-huawei", ""}, nil},
		{equipmentReference{"Dyness", "lithium-dyness", ""}, []equipmentReference{
			{"Dyness áp cao", "lithium-dyness-ap-cao", ""},
			{"Dyness áp thấp", "lithium-dyness-ap-thap", ""},
		}},
		{equipmentReference{"Anker SOLIX", "anker-solix", ""}, []equipmentReference{
			{"Solarbank 3", "bo-luu-tru-dien-mat-troi-anker-solix-solarbank-3", ""},
		}},
		{equipmentReference{"Hoymiles", "luu-tru-lithium-hoymiles", ""}, nil},
		{equipmentReference{"AlphaESS", "lithium-alpha-ess", ""}, nil},
	},
	"all-in-one": {
		{equipmentReference{"Hoymiles", "all-in-one-hoymiles", ""}, nil},
		{equipmentReference{"Anker SOLIX", "bo-luu-tru-dien-mat-troi-anker-solix-solarbank-3", "Solarbank 3"}, nil},
		{equipmentReference{"Sigenergy", "luu-tru-lithium-sigen", ""}, nil},
	},
	"bess": {
		{equipmentReference{"Sigenergy", "pin-luu-tru-bess-sigenergy", ""}, nil},
		{equipmentReference{"Hoymiles", "pin-luu-tru-bess-hoymiles", ""}, nil},
		{equipmentReference{"Solis", "pin-luu-tru-bess-solis", ""}, []equipmentReference{
			{"EverCore 120 kWh", "evercore-120kwh-pin-luu-tru-dien-evercore-solis-120kwh", "120,6 kWh · 384 V · IP55"},
		}},
		{equipmentReference{"Huawei", "lithium-huawei", ""}, nil},
		{equipmentReference{"AlphaESS", "pin-luu-tru-bess-alphaess", ""}, nil},
	},
	"phu-kien-he-thong-khung": {
		{equipmentReference{"Tủ điện", "tu-dien", ""}, nil},
		{equipmentReference{"Dây DC", "day-dc", ""}, nil},
		{equipmentReference{"Tiếp địa", "he-thong-tiep-dia-dan-dung-dien-nang-luong-mat-troi", ""}, nil},
	},
}
