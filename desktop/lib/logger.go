package main

import (
	"encoding/json"
	"net"
	"os"
	"time"
)

type Event struct {
	Command   string `json:"command"`
	ExitCode  string `json:"exitCode"`
	Cwd       string `json:"cwd"`
	Timestamp int64  `json:"timestamp"`
}

func main() {
	cmd := ""
	exit := ""
	cwd := ""

	if len(os.Args) > 1 {
		cmd = os.Args[1]
	}
	if len(os.Args) > 2 {
		exit = os.Args[2]
	}
	if len(os.Args) > 3 {
		cwd = os.Args[3]
	}

	event := Event{
		Command:   cmd,
		ExitCode:  exit,
		Cwd:       cwd,
		Timestamp: time.Now().UnixMilli(),
	}

	data, _ := json.Marshal(event)

	conn, err := net.Dial("tcp", "127.0.0.1:4545")
	if err != nil {
		return
	}

	conn.Write(data)
	conn.Close()
}
