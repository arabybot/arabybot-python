package main

import (
	"os"

	"github.com/grafana/grafana-plugin-sdk-go/backend/datasource"
	"github.com/grafana/grafana-plugin-sdk-go/backend/log"

	"gitlab.com/arabyhost/grafana-domain-expiry/pkg/plugin"
)

func main() {
	if err := datasource.Manage("arabyhost-domainexpiry-datasource", plugin.New, datasource.ManageOpts{}); err != nil {
		log.DefaultLogger.Error(err.Error())
		os.Exit(1)
	}
}
