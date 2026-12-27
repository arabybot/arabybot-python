// Package certificate finds out when the TLS certificate of a site ends.
package certificate

import (
	"context"
	"crypto/tls"
	"crypto/x509"
	"errors"
	"net"
	"net/netip"
	"syscall"
	"time"
)

// State says how a certificate is doing.
type State string

const (
	OK        State = "ok"
	Expired   State = "expired"
	WrongName State = "wrongname" // made for another site
	Untrusted State = "untrusted" // browsers do not know who issued it
	Private   State = "private"   // an internal address, which the settings do not allow
	Silent    State = "silent"
)

// Answer is what a site shows.
type Answer struct {
	State  State
	Ends   time.Time // zero when there was no certificate
	Issuer string
}

const (
	patience = 9 * time.Second
	pause    = 2 * time.Second // before the second and last try
)

var errPrivate = errors.New("this address is not on the public internet")

// Look opens a TLS connection to host:port and reads the certificate. Internal addresses are refused unless allowed.
func Look(ctx context.Context, host, port string, internal bool) Answer {
	answer := look(ctx, host, port, internal, nil)
	if answer.State != Silent {
		return answer
	}
	select { // one lost packet is no reason for a gap in a dashboard
	case <-ctx.Done():
		return answer
	case <-time.After(pause):
		return look(ctx, host, port, internal, nil)
	}
}

func look(ctx context.Context, host, port string, internal bool, roots *x509.CertPool) Answer {
	ctx, cancel := context.WithTimeout(ctx, patience)
	defer cancel()
	dialer := &net.Dialer{}
	if !internal {
		dialer.Control = func(_, address string, _ syscall.RawConn) error { return public(address) }
	}
	line, err := dialer.DialContext(ctx, "tcp", net.JoinHostPort(host, port))
	if err != nil {
		if errors.Is(err, errPrivate) {
			return Answer{State: Private}
		}
		return Answer{State: Silent}
	}
	defer func() { _ = line.Close() }()
	session := tls.Client(line, &tls.Config{ServerName: host, RootCAs: roots, MinVersion: tls.VersionTLS12})
	err = session.HandshakeContext(ctx)
	// A certificate that is over or belongs to another site ends the connection, and comes back with the reason: its date is wanted too.
	var bad *tls.CertificateVerificationError
	switch {
	case errors.As(err, &bad):
		return judge(bad.UnverifiedCertificates, host, roots, time.Now())
	case err != nil:
		return Answer{State: Silent}
	}
	return judge(session.ConnectionState().PeerCertificates, host, roots, time.Now())
}

func judge(chain []*x509.Certificate, host string, roots *x509.CertPool, now time.Time) Answer {
	if len(chain) == 0 {
		return Answer{State: Silent}
	}
	leaf := chain[0]
	answer := Answer{State: OK, Ends: leaf.NotAfter.UTC(), Issuer: issuer(leaf)}
	between := x509.NewCertPool()
	for _, one := range chain[1:] {
		between.AddCert(one)
	}
	switch {
	case now.After(leaf.NotAfter):
		answer.State = Expired
	case leaf.VerifyHostname(host) != nil:
		answer.State = WrongName
	default:
		if _, err := leaf.Verify(x509.VerifyOptions{Roots: roots, Intermediates: between, CurrentTime: now}); err != nil {
			answer.State = Untrusted
		}
	}
	return answer
}

func issuer(leaf *x509.Certificate) string {
	if len(leaf.Issuer.Organization) > 0 {
		return leaf.Issuer.Organization[0]
	}
	return leaf.Issuer.CommonName
}

var shared = netip.MustParsePrefix("100.64.0.0/10")

func public(address string) error {
	at, err := netip.ParseAddrPort(address)
	if err != nil {
		return errPrivate
	}
	ip := at.Addr().Unmap()
	if !ip.IsGlobalUnicast() || ip.IsPrivate() || shared.Contains(ip) {
		return errPrivate
	}
	return nil
}
