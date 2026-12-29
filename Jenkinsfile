pipeline {
    agent any
    options {
        disableConcurrentBuilds()
        timestamps()
    }
    stages {
        stage('Build container') {
            steps {
                sh 'docker build -t vibetune:ci-$BUILD_NUMBER .'
            }
        }
        stage('Smoke test') {
            steps {
                sh '''
                    set -eu
                    container_id=$(docker run --rm -d -p 127.0.0.1::80 "vibetune:ci-$BUILD_NUMBER")
                    trap 'docker stop "$container_id" >/dev/null 2>&1 || true' EXIT
                    port=$(docker port "$container_id" 80/tcp | sed -n 's/.*://p' | head -1)
                    ready=false
                    for i in $(seq 1 20); do
                        if curl -fsS "http://127.0.0.1:$port/healthz" | grep -qx ok; then
                            ready=true
                            break
                        fi
                        sleep 1
                    done
                    test "$ready" = true
                    curl -fsS "http://127.0.0.1:$port/" | grep -q VibeTune
                '''
            }
        }
    }
    post {
        always {
            sh 'docker image rm "vibetune:ci-$BUILD_NUMBER" >/dev/null 2>&1 || true'
        }
    }
}
